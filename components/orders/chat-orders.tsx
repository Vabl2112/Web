"use client"

import { useState } from "react"
import { ChatOrderDialog } from "@/components/orders/order-form"
import { OrderSummary } from "@/components/orders/order-summary"
import { Button } from "@/components/ui/button"
import { useFeatures } from "@/lib/features"
import type { Conversation } from "@/lib/messaging"
import { useConversationOrders } from "@/lib/orders-hooks"

/** How many orders of the pair the strip shows: the active ones first; the rest are in the cabinet. */
const SHOWN = 2

/**
 * The orders of the pair above the messages of the chat window (ADR 0029): the active ones with the caller's steps, and the button to
 * start one: the buyer asks the master ("Оформить заказ"), the master offers ("Предложить заказ"). Nothing while orders are off.
 */
export function ChatOrders({ conversation, onNavigate }: { conversation: Conversation; onNavigate(): void }) {
  const { orders: enabled } = useFeatures()
  const { data } = useConversationOrders(enabled ? conversation.id : null)
  const [open, setOpen] = useState(false)
  if (!enabled) return null

  const items = data?.items ?? []
  const active = items.filter((order) => order.state === "REQUESTED" || order.state === "ACCEPTED" || order.state === "READY")
  const shown = (active.length > 0 ? active : items).slice(0, SHOWN)
  const buyer = conversation.myRole === "BUYER"
  // A buyer orders from a showcase that is public; a deleted account takes no orders.
  const canStart = !conversation.counterpart.deleted && (!buyer || conversation.counterpart.creatorId !== undefined)
  const target = buyer
    ? { kind: "request" as const, creatorId: conversation.counterpart.creatorId ?? "" }
    : { kind: "offer" as const, conversationId: conversation.id }

  return (
    <section aria-label="Заказы" className="flex flex-col gap-2 border-b border-border px-4 py-3">
      {shown.map((order) => (
        <OrderSummary key={order.id} order={order} href={`/cabinet/orders/${order.id}`} onNavigate={onNavigate} compact />
      ))}
      {canStart ? (
        <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => setOpen(true)}>
          {buyer ? "Оформить заказ" : "Предложить заказ"}
        </Button>
      ) : null}
      <ChatOrderDialog target={target} open={open} onClose={() => setOpen(false)} />
    </section>
  )
}
