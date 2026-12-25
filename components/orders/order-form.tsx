"use client"

import { type ComponentProps, type ReactNode, useId, useState } from "react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { ConfirmAddress } from "@/components/auth/confirm-address"
import { FormAlert } from "@/components/auth/form-alert"
import { useChat } from "@/components/messaging/chat-provider"
import { OrderHints } from "@/components/orders/order-hints"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { unwrap } from "@/lib/api/answers"
import { api, withReturnTo } from "@/lib/api/client"
import { ApiError, errorTextOf } from "@/lib/api/errors"
import { useSession } from "@/lib/auth/session"
import { useFeatures } from "@/lib/features"
import { refreshInbox } from "@/lib/messaging-hooks"
import { MAX_ORDER_TEXT, type Order, dateOrNothing, orderTextProblem, requiredPrice } from "@/lib/orders"
import { refreshOrders } from "@/lib/orders-hooks"
import { cn } from "@/lib/utils"

/** The query that brings a guest back to the open form after the login; its value is the showcase, as a page may list many. */
const ORDER_PARAM = "order"

/** The text of a refusal of the form; the codes that mean something else elsewhere get the words of an order. */
function orderErrorText(error: unknown): string {
  if (error instanceof ApiError && error.code === "OWN_TARGET") return "Это ваша витрина: заказать у себя нельзя."
  return errorTextOf(error)
}

type Target = { kind: "request"; creatorId: string; listingId?: string } | { kind: "offer"; conversationId: string }

/** The form of a new order: the buyer's wishes and a wished date, or the master's terms with the price and the date. */
function OrderForm({ target, onDone }: { target: Target; onDone(order: Order): void }) {
  const [text, setText] = useState("")
  const [price, setPrice] = useState("")
  const [date, setDate] = useState("")
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const ids = { text: useId(), price: useId(), date: useId() }
  const offer = target.kind === "offer"

  const send = async () => {
    const problem = orderTextProblem(text)
    if (problem) return setFailure(problem)
    const day = dateOrNothing(date)
    setBusy(true)
    setFailure(null)
    try {
      let order: Order
      if (target.kind === "offer") {
        const parsed = requiredPrice(price)
        if ("problem" in parsed) {
          setBusy(false)
          return setFailure(parsed.problem)
        }
        const body = { conversationId: target.conversationId, text: text.trim(), priceMinor: parsed.minor, ...(day ? { dueDate: day } : {}) }
        order = await unwrap(api.POST("/v1/orders/offers", { body }))
      } else {
        const body = {
          creatorId: target.creatorId,
          ...(target.listingId ? { listingId: target.listingId } : {}),
          text: text.trim(),
          ...(day ? { wantedBy: day } : {}),
        }
        order = await unwrap(api.POST("/v1/orders", { body }))
      }
      await Promise.all([refreshOrders(), refreshInbox()])
      onDone(order)
    } catch (error) {
      setFailure(orderErrorText(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        void send()
      }}
    >
      {failure ? <FormAlert message={failure} /> : null}
      <Label htmlFor={ids.text}>{offer ? "Условия" : "Что нужно сделать"}</Label>
      <Textarea id={ids.text} rows={4} maxLength={MAX_ORDER_TEXT} value={text} onChange={(event) => setText(event.target.value)} />
      {offer ? (
        <>
          <Label htmlFor={ids.price}>Цена, ₽</Label>
          <Input id={ids.price} inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} />
        </>
      ) : null}
      <Label htmlFor={ids.date}>{offer ? "Срок (необязательно)" : "Желаемая дата (необязательно)"}</Label>
      <Input id={ids.date} type="date" value={date} onChange={(event) => setDate(event.target.value)} />
      <OrderHints />
      <div className="flex justify-end">
        <Button type="submit" disabled={busy}>
          {busy ? "Отправляем…" : offer ? "Предложить" : "Отправить запрос"}
        </Button>
      </div>
    </form>
  )
}

interface OrderButtonProps {
  creatorId: string
  /** The listing the person is looking at: it goes with the order, its title and type are kept in it. */
  listing?: { id: string; title: string }
  label?: ReactNode
  className?: string
  variant?: ComponentProps<typeof Button>["variant"]
}

/**
 * "Заказать" on a listing or a showcase (ADR 0029). A guest is sent to the login page and comes back with the form open; a signed-in
 * person writes the wishes in a dialog, and the conversation with the master opens with the request in it. Nothing while orders are off.
 */
export function OrderButton({ creatorId, listing, label = "Заказать", className, variant }: OrderButtonProps) {
  const { orders } = useFeatures()
  const { account, isLoading } = useSession()
  const chat = useChat()
  const pathname = usePathname()
  const searchParams = useSearchParams()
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
              {listing ? `Заказ позиции «${listing.title}». ` : ""}Цену и срок назовёт мастер, когда примет заказ.
            </DialogDescription>
          </DialogHeader>
          {!account.emailVerified ? <ConfirmAddress purpose="Чтобы отправить запрос мастеру" returnTo={back} /> : null}
          {open && account.emailVerified ? (
            <OrderForm
              target={{ kind: "request", creatorId, ...(listing ? { listingId: listing.id } : {}) }}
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
export function ChatOrderDialog({ target, open, onClose }: { target: Target; open: boolean; onClose(): void }) {
  const offer = target.kind === "offer"
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{offer ? "Предложить заказ" : "Оформить заказ"}</DialogTitle>
          <DialogDescription>
            {offer ? "Запишите, о чём договорились: покупатель примет заказ или откажется." : "Цену и срок назовёт мастер, когда примет заказ."}
          </DialogDescription>
        </DialogHeader>
        {open ? <OrderForm target={target} onDone={onClose} /> : null}
      </DialogContent>
    </Dialog>
  )
}
