"use client"

import { useRouter } from "next/navigation"
import Link from "@/components/link"
import { BuyerRating } from "@/components/orders/buyer-rating"
import { OrderSteps } from "@/components/orders/order-steps"
import { Badge } from "@/components/ui/badge"
import { formatPrice } from "@/lib/format"
import { counterpartName } from "@/lib/messaging"
import { type Order, type OrderState, STATE_LABELS, formatOrderDate, formatOrderMoment, isOverdue, orderSubjectOf, waitingText, waitsForMe } from "@/lib/orders"
import { useTimeZone } from "@/lib/use-time-zone"

const VARIANTS = {
  REQUESTED: "outline",
  ACCEPTED: "default",
  READY: "default",
  COMPLETED: "secondary",
  DECLINED: "secondary",
  CANCELLED: "secondary",
  EXPIRED: "secondary",
} as const satisfies Record<OrderState, string>

/** The state of an order as it is: what an administrator sees. */
export function OrderStateBadge({ state }: { state: OrderState }) {
  return <Badge variant={VARIANTS[state]}>{STATE_LABELS[state]}</Badge>
}

/** The state for a side of the order: «Ждёт вас» when the next step is theirs, the same words in the chat, in the list and on the page (ADR 0077). */
export function OrderBadge({ order }: { order: Order }) {
  return waitsForMe(order) ? <Badge>Ждёт вас</Badge> : <OrderStateBadge state={order.state} />
}

/** «Срок прошёл» next to the state of an order in work whose date is behind (ADR 0064). */
export function OverdueBadge({ order }: { order: Order }) {
  return isOverdue(order) ? <Badge variant="destructive">Срок прошёл</Badge> : null
}

/** The date of an order: what was agreed, or what the buyer wished; nothing without one. */
export function orderDateOf(order: Order): string | null {
  if (order.dueDate) return `срок ${formatOrderDate(order.dueDate)}`
  return order.wantedBy ? `желательно к ${formatOrderDate(order.wantedBy)}` : null
}

/** The price and the date of an order in one line. */
export function orderTermsOf(order: Order): string[] {
  const price = order.priceMinor === undefined ? null : formatPrice(order.priceMinor, order.currency)
  return [price, orderDateOf(order)].filter((term) => term !== null)
}

interface OrderSummaryProps {
  order: Order
  /** Where the title leads (the card of the order); without it the title is plain text. */
  href?: string
}

/**
 * An order in a list: who, what, the terms, when it was made, what it waits for, the rating of the buyer for the master, and the caller's
 * steps.
 */
export function OrderSummary({ order, href }: OrderSummaryProps) {
  const router = useRouter()
  const { title, text } = orderSubjectOf(order)
  const timeZone = useTimeZone()
  const waiting = waitingText(order, timeZone)
  const terms = orderTermsOf(order)
  return (
    <article className="flex flex-col gap-2 rounded-lg border border-border p-4">
      <div className="flex flex-wrap items-center gap-2">
        <OrderBadge order={order} />
        <OverdueBadge order={order} />
        <h3 className="min-w-0 font-semibold">
          {href ? (
            // The place for a touch would be cut off by `truncate`, so the text inside is what gets shortened.
            <Link href={href} className="touch-area block underline-offset-4 hover:underline">
              <span className="block truncate">{title}</span>
            </Link>
          ) : (
            <span className="block truncate">{title}</span>
          )}
        </h3>
      </div>
      <p className="text-sm text-muted-foreground">
        {order.myRole === "BUYER" ? "Мастер" : "Покупатель"}: {counterpartName(order.counterpart)}
        {terms.length > 0 ? ` · ${terms.join(" · ")}` : null}
      </p>
      <p className="line-clamp-3 text-sm whitespace-pre-wrap">{text}</p>
      <p className="text-sm text-muted-foreground">
        Создан <time dateTime={order.createdAt}>{formatOrderMoment(order.createdAt, timeZone)}</time>
      </p>
      {waiting ? <p className="text-sm">{waiting}</p> : null}
      <BuyerRating order={order} />
      <OrderSteps order={order} onReceived={() => router.push(`/cabinet/orders/${order.id}`)} />
    </article>
  )
}
