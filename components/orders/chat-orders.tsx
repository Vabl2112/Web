"use client"

import { useId, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "@/components/link"
import { ChevronDown, Plus } from "lucide-react"
import { BuyerRating } from "@/components/orders/buyer-rating"
import { ChatOrderDialog } from "@/components/orders/order-form"
import { OrderSteps } from "@/components/orders/order-steps"
import { OrderBadge, OverdueBadge, orderDateOf } from "@/components/orders/order-summary"
import { Button } from "@/components/ui/button"
import { useIsWide } from "@/hooks/use-mobile"
import { useFeatures } from "@/lib/features"
import { formatPrice } from "@/lib/format"
import type { Conversation } from "@/lib/messaging"
import { type Order, hasStarted, orderSubjectOf, waitingText } from "@/lib/orders"
import { useConversationOrders } from "@/lib/orders-hooks"
import { cn } from "@/lib/utils"

/** How many orders of the pair the strip shows: the active ones first; the rest are in the cabinet. */
const SHOWN = 2

/**
 * One order of the strip: a line with the state, the title and the price, and under it, when it is open, the terms and the steps. On a
 * phone it starts closed, so that the messages have the window; an order that waits for the person says so on the line.
 */
function ChatOrder({ order, startsOpen, onNavigate }: { order: Order; startsOpen: boolean; onNavigate(): void }) {
  const [open, setOpen] = useState(startsOpen)
  const panel = useId()
  const router = useRouter()
  const waiting = waitingText(order)
  const date = orderDateOf(order)
  return (
    <article className="min-w-0 rounded-lg border border-border">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? panel : undefined}
        onClick={() => setOpen(!open)}
        className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm outline-none hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <OrderBadge order={order} />
        <span className="min-w-0 flex-1 truncate font-medium">{orderSubjectOf(order).title}</span>
        {order.priceMinor !== undefined ? <span className="shrink-0 font-semibold">{formatPrice(order.priceMinor, order.currency)}</span> : null}
        <ChevronDown aria-hidden className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open ? (
        <div id={panel} className="flex flex-col gap-2 px-3 pb-3 text-sm">
          {date ? <p className="text-muted-foreground first-letter:uppercase">{date}</p> : null}
          <OverdueBadge order={order} />
          {waiting ? <p>{waiting}</p> : null}
          <BuyerRating order={order} />
          <OrderSteps
            order={order}
            onReceived={() => {
              onNavigate()
              router.push(`/cabinet/orders/${order.id}`)
            }}
          />
          <Link href={`/cabinet/orders/${order.id}`} onClick={onNavigate} className="w-fit underline underline-offset-4">
            Открыть заказ
          </Link>
        </div>
      ) : null}
    </article>
  )
}

/**
 * The orders of the pair above the messages of the chat window (ADR 0029): the active ones with the caller's steps, and the button to
 * start one: the buyer asks the master ("Оформить заказ"), the master offers ("Предложить заказ"), one at a time. Nothing while orders are off.
 */
export function ChatOrders({ conversation, onNavigate }: { conversation: Conversation; onNavigate(): void }) {
  const { orders: enabled } = useFeatures()
  const { data } = useConversationOrders(enabled ? conversation.id : null)
  const wide = useIsWide()
  const [open, setOpen] = useState(false)
  const strip = useRef<HTMLElement>(null)
  if (!enabled) return null

  const items = data?.items ?? []
  const active = items.filter((order) => order.state === "REQUESTED" || order.state === "ACCEPTED" || order.state === "READY")
  const shown = (active.length > 0 ? active : items).slice(0, SHOWN)
  const buyer = conversation.myRole === "BUYER"
  // A buyer orders from a showcase that is public; a deleted or suspended account takes no orders. While what the person has started waits
  // for an answer, the API refuses the next one: the button would only lead to a form that cannot be sent (ADR 0077).
  const { deleted, suspended, creatorId } = conversation.counterpart
  const canStart = !deleted && !suspended && !hasStarted(items, conversation.myRole) && (!buyer || creatorId !== undefined)
  if (shown.length === 0 && !canStart) return null
  const target = buyer
    ? { kind: "request" as const, creatorId: creatorId ?? "" }
    : { kind: "offer" as const, conversationId: conversation.id }

  return (
    <section ref={strip} tabIndex={-1} aria-label="Заказы" className="outline-none flex items-start gap-2 border-b border-border px-3 py-2 lg:flex-col lg:items-stretch lg:px-4 lg:py-3">
      {shown.length > 0 ? (
        <div className="flex max-h-[45dvh] min-w-0 flex-1 flex-col gap-2 overflow-y-auto">
          {shown.map((order) => (
            <ChatOrder key={order.id} order={order} startsOpen={wide} onNavigate={onNavigate} />
          ))}
        </div>
      ) : null}
      {canStart ? (
        // Beside an order there is room for the plus only; the words stay as the name of the button.
        <Button type="button" variant="outline" className="h-11 w-fit min-w-11 lg:h-9" onClick={() => setOpen(true)}>
          <Plus aria-hidden className="size-4" />
          <span className={shown.length > 0 ? "max-lg:sr-only" : undefined}>{buyer ? "Оформить заказ" : "Предложить заказ"}</span>
        </Button>
      ) : null}
      <ChatOrderDialog target={target} open={open} onClose={() => setOpen(false)} onSentFocus={() => strip.current?.focus()} />
    </section>
  )
}
