"use client"

import { type ComponentProps, type ReactNode, useRef, useState } from "react"
import Link from "@/components/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { ConfirmAddress } from "@/components/auth/confirm-address"
import { FormAlert } from "@/components/auth/form-alert"
import { TextField } from "@/components/auth/text-field"
import { TextAreaField } from "@/components/cabinet/fields"
import { PauseNote } from "@/components/catalog/pause-note"
import { DraftNotice } from "@/components/draft-notice"
import { useChat } from "@/components/messaging/chat-provider"
import { OrderHints } from "@/components/orders/order-hints"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useDraft } from "@/hooks/use-draft"
import { agreedDayLimits, agreedDayProblem } from "@/lib/agreed-day"
import { unwrap } from "@/lib/api/answers"
import { api, withReturnTo } from "@/lib/api/client"
import { ApiError, errorTextOf } from "@/lib/api/errors"
import { useSession } from "@/lib/auth/session"
import { useCreationKey } from "@/lib/creation-key"
import { useFeatures, useRefreshFeatures } from "@/lib/features"
import { formatPrice, quoted } from "@/lib/format"
import { refreshInbox } from "@/lib/messaging-hooks"
import { MAX_ORDER_TEXT, type Order, dateOrNothing, orderTextProblem, requiredPrice } from "@/lib/orders"
import { refreshOrders, rereadListing, useShowcaseNow } from "@/lib/orders-hooks"
import { cn } from "@/lib/utils"

/** The query that brings a guest back to the open form after the login; its value is the showcase, as a page may list many. */
const ORDER_PARAM = "order"

/** The text of a refusal of the form; the codes that mean something else elsewhere get the words of an order. */
function orderErrorText(error: unknown, target: Target): string {
  if (error instanceof ApiError && error.code === "OWN_TARGET") return "Это ваша витрина: заказать у себя нельзя."
  if (error instanceof ApiError && error.code === "NOT_FOUND" && target.kind === "request") {
    return target.listing ? "Этой позиции больше нет на витрине. Напишите мастеру или выберите другую." : "Этой витрины сейчас нет на сайте."
  }
  return errorTextOf(error)
}

type Target = { kind: "request"; creatorId: string; listing?: OrderedListing; again?: string } | { kind: "offer"; conversationId: string }

const BLANK = { text: "", price: "", date: "" }
type OrderFields = typeof BLANK

const placeOf = (target: Target) =>
  target.kind === "offer"
    ? `offer:${target.conversationId}`
    : `${target.again === undefined ? "order" : "again"}:${target.creatorId}:${target.listing?.id ?? ""}`

/** The form of a new order: the buyer's wishes and a wished date, or the master's terms with the price and the date. */
function OrderForm({ target, onDone, onPriceChanged }: { target: Target; onDone(order: Order): void; onPriceChanged?(): void }) {
  // «Заказать снова» begins with the words of the order that is done.
  const again = target.kind === "request" ? target.again : undefined
  const [form, setForm, draft] = useDraft(placeOf(target), again === undefined ? BLANK : { ...BLANK, text: again })
  const [errors, setErrors] = useState<Partial<OrderFields>>({})
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const offer = target.kind === "offer"

  const change = (key: keyof OrderFields) => (event: { target: { value: string } }) => {
    setForm((current) => ({ ...current, [key]: event.target.value }))
    setErrors((current) => ({ ...current, [key]: undefined }))
  }

  const creation = useCreationKey(placeOf(target))
  const refreshFeatures = useRefreshFeatures()
  const send = async () => {
    const { text, date } = form
    const price = offer ? requiredPrice(form.price) : null
    const wrong = {
      text: orderTextProblem(text) ?? undefined,
      price: price && "problem" in price ? price.problem : undefined,
      date: agreedDayProblem(date),
    }
    setErrors(wrong)
    if (wrong.text || wrong.price || wrong.date) return
    const day = dateOrNothing(date)
    setBusy(true)
    setFailure(null)
    try {
      let order: Order
      if (target.kind === "offer") {
        const priceMinor = price && "minor" in price ? price.minor : 0
        const body = { conversationId: target.conversationId, text: text.trim(), priceMinor, ...(day ? { dueDate: day } : {}) }
        order = await unwrap(api.POST("/v1/orders/offers", { params: { header: creation.header(body) }, body }))
      } else {
        const body = {
          creatorId: target.creatorId,
          ...(target.listing ? { listingId: target.listing.id } : {}),
          // At this price the order goes to work at once, so the API has to know that it is the one of this page (ADR 0084).
          ...(target.listing?.readyPriceMinor === undefined ? {} : { seenPriceMinor: target.listing.readyPriceMinor }),
          text: text.trim(),
          ...(day ? { wantedBy: day } : {}),
        }
        order = await unwrap(api.POST("/v1/orders", { params: { header: creation.header(body) }, body }))
      }
      creation.done()
      draft.clear()
      await Promise.all([refreshOrders(), refreshInbox()])
      onDone(order)
    } catch (error) {
      // An administrator may have switched the orders off meanwhile, which is the same answer: the form goes then, and nothing untrue is said.
      if (error instanceof ApiError && error.code === "NOT_FOUND") await refreshFeatures()
      setFailure(orderErrorText(error, target))
      if (error instanceof ApiError && error.code === "LISTING_PRICE_CHANGED") onPriceChanged?.()
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        void send()
      }}
    >
      {failure ? <FormAlert message={failure} /> : null}
      <DraftNotice shown={draft.restored} onDrop={draft.clear} />
      <TextAreaField
        label={offer ? "Условия" : "Что нужно сделать"}
        rows={4}
        limit={MAX_ORDER_TEXT}
        value={form.text}
        onChange={change("text")}
        error={errors.text}
      />
      {offer ? <TextField label="Цена, ₽" inputMode="decimal" value={form.price} onChange={change("price")} error={errors.price} /> : null}
      <TextField
        label={offer ? "Срок (необязательно)" : "Желаемая дата (необязательно)"}
        type="date"
        {...agreedDayLimits()}
        value={form.date}
        onChange={change("date")}
        error={errors.date}
      />
      <OrderHints />
      <div className="flex justify-end">
        <Button type="submit" disabled={busy}>
          {busy ? "Отправляем…" : offer ? "Предложить" : "Отправить запрос"}
        </Button>
      </div>
    </form>
  )
}

export interface OrderedListing {
  id: string
  title: string
  /** The price of a ready product as the page shows it: at this price the order needs no second word of the buyer (ADR 0063). */
  readyPriceMinor?: number
}

interface OrderButtonProps {
  creatorId: string
  /** The listing the person is looking at: it goes with the order, its title and type are kept in it. */
  listing?: OrderedListing
  /** The text of an earlier order, to begin with («Заказать снова»). */
  again?: string
  label?: ReactNode
  className?: string
  variant?: ComponentProps<typeof Button>["variant"]
}

/**
 * "Заказать" on a listing or a showcase (ADR 0029). A guest is sent to the login page and comes back with the form open; a signed-in
 * person writes the wishes in a dialog, and the conversation with the master opens with the request in it. Nothing while orders are off.
 */
export function OrderButton({ creatorId, listing, again, label = "Заказать", className, variant }: OrderButtonProps) {
  const { orders } = useFeatures()
  const { account, isLoading } = useSession()
  const chat = useChat()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const router = useRouter()
  const [opened, setOpened] = useState(false)
  const [dismissed, setDismissed] = useState(false)

  if (!orders) return null
  // The same place while the browser asks who is signed in, so the page does not jump.
  if (isLoading) {
    return (
      <Button type="button" disabled aria-hidden variant={variant} className={cn("invisible w-fit", className)}>
        {label}
      </Button>
    )
  }

  const query = new URLSearchParams(searchParams.toString())
  query.set(ORDER_PARAM, creatorId)
  const back = `${pathname}?${query.toString()}`

  if (account === null) {
    return (
      <Button asChild variant={variant} className={cn("w-fit", className)}>
        <Link href={withReturnTo("/login", back)}>{label}</Link>
      </Button>
    )
  }

  const open = opened || (searchParams.get(ORDER_PARAM) === creatorId && !dismissed)
  const close = () => {
    setOpened(false)
    setDismissed(true)
  }

  return (
    <>
      <Button type="button" variant={variant} className={cn("w-fit", className)} onClick={() => setOpened(true)}>
        {label}
      </Button>
      <Dialog open={open} onOpenChange={(next) => (next ? setOpened(true) : close())}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Заказать у мастера</DialogTitle>
            <DialogDescription>
              {listing ? `Заказ позиции ${quoted(listing.title)}. ` : ""}
              {listing?.readyPriceMinor !== undefined
                ? `Если мастер подтвердит цену витрины, ${formatPrice(listing.readyPriceMinor)}, заказ сразу пойдёт в работу. Другую цену он сначала предложит вам.`
                : "Мастер назовёт цену и срок, а вы согласитесь или откажетесь."}
            </DialogDescription>
          </DialogHeader>
          {!account.emailVerified ? <ConfirmAddress purpose="Чтобы отправить запрос мастеру" returnTo={back} /> : null}
          {open && account.emailVerified ? (
            <OrderForm
              target={{ kind: "request", creatorId, listing, again }}
              // The price comes with the page of the listing, and with «Заказать снова» from a read of its own.
              onPriceChanged={() => {
                router.refresh()
                if (listing) void rereadListing(listing.id)
              }}
              onDone={(order) => {
                close()
                chat.open(order.conversationId)
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  )
}

/** The form of a new order inside the chat window: the buyer asks the master of the conversation, the master offers to the buyer. */
interface ChatOrderDialogProps {
  target: Target
  open: boolean
  onClose(): void
  /** Takes the focus after an order is sent: the button that opened the form is gone while the order waits (ADR 0077). */
  onSentFocus(): void
}

export function ChatOrderDialog({ target, open, onClose, onSentFocus }: ChatOrderDialogProps) {
  const sent = useRef(false)
  const offer = target.kind === "offer"
  // The chat does not know that the master is on a pause (ADR 0065): said here, before the wishes are written.
  const { data: showcase } = useShowcaseNow(open && target.kind === "request" ? target.creatorId : null)
  const pausedUntil = showcase?.ordersPausedUntil
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent
        onCloseAutoFocus={(event) => {
          if (!sent.current) return
          sent.current = false
          event.preventDefault()
          onSentFocus()
        }}
      >
        <DialogHeader>
          <DialogTitle>{offer ? "Предложить заказ" : "Оформить заказ"}</DialogTitle>
          <DialogDescription>
            {offer ? "Запишите, о чём договорились: покупатель примет заказ или откажется." : "Мастер назовёт цену и срок, а вы согласитесь или откажетесь."}
          </DialogDescription>
        </DialogHeader>
        {pausedUntil ? (
          <div className="flex flex-col gap-2 text-sm">
            <PauseNote until={pausedUntil} />
            <p className="text-muted-foreground">Написать мастеру можно и сейчас, прямо в этой переписке.</p>
          </div>
        ) : null}
        {open && !pausedUntil ? (
          <OrderForm
            target={target}
            onDone={() => {
              sent.current = true
              onClose()
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
