"use client"

import Link from "next/link"
import { BuyerRating } from "@/components/orders/buyer-rating"
import { OrderSteps } from "@/components/orders/order-steps"
import { Badge } from "@/components/ui/badge"
import { formatPrice } from "@/lib/format"
import { counterpartName } from "@/lib/messaging"
import { type Order, type OrderState, STATE_LABELS, formatOrderDate, formatOrderMoment, orderSubjectOf, waitingText } from "@/lib/orders"

const VARIANTS = {
  REQUESTED: "outline",
  ACCEPTED: "default",
  READY: "default",
  COMPLETED: "secondary",
  DECLINED: "secondary",
  CANCELLED: "secondary",
  EXPIRED: "secondary",
} as const satisfies Record<OrderState, string>

export function OrderStateBadge({ state }: { state: OrderState }) {
  return <Badge variant={VARIANTS[state]}>{STATE_LABELS[state]}</Badge>
}

/** The price and the dates of an order in one line: what was agreed, or what the buyer wished. */
export function orderTermsOf(order: Order): string[] {
  const terms: string[] = []
  if (order.priceMinor !== undefined) terms.push(formatPrice(order.priceMinor, order.currency))
  if (order.dueDate) terms.push(`срок ${formatOrderDate(order.dueDate)}`)
  else if (order.wantedBy) terms.push(`желательно к ${formatOrderDate(order.wantedBy)}`)
  return terms
}

interface OrderSummaryProps {
  order: Order
  /** Where the title leads (the card of the order); without it the title is plain text. */
  href?: string
  /** A link of the summary leads to another page (the chat window gets out of the way). */
  onNavigate?(): void
  /** The tight form of the chat strip: no text of the order. */
  compact?: boolean
}

/**
 * An order in a list or in the strip of a chat: who, what, the terms, when it was made, what it waits for, the rating of the buyer for the master, and the
 * caller's steps.
 */
export function OrderSummary({ order, href, onNavigate, compact = false }: OrderSummaryProps) {
  const { title, text } = orderSubjectOf(order)
  const waiting = waitingText(order)
  const terms = orderTermsOf(order)
  return (
    <article className="flex flex-col gap-2 rounded-lg border border-border p-4">
      <div className="flex flex-wrap items-center gap-2">
        <OrderStateBadge state={order.state} />
        <h3 className="min-w-0 truncate font-semibold">
          {href ? (
            <Link href={href} onClick={onNavigate} className="underline-offset-4 hover:underline">
              {title}
            </Link>
          ) : (
            title
          )}
        </h3>
      </div>
      <p className="text-sm text-muted-foreground">
        {order.myRole === "BUYER" ? "Мастер" : "Покупатель"}: {counterpartName(order.counterpart)}
        {terms.length > 0 ? ` · ${terms.join(" · ")}` : null}
      </p>
      {compact ? null : <p className="line-clamp-3 text-sm break-words whitespace-pre-wrap">{text}</p>}
      {compact ? null : (
        <p className="text-sm text-muted-foreground">
          Создан <time dateTime={order.createdAt}>{formatOrderMoment(order.createdAt)}</time>
        </p>
      )}
      {waiting ? <p className="text-sm">{waiting}</p> : null}
      <BuyerRating order={order} />
      <OrderSteps order={order} />
    </article>
  )
}
