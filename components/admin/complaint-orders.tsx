"use client"

import { useId, useState } from "react"
import { LoadFailure } from "@/components/load-failure"
import { OrderStateBadge } from "@/components/orders/order-summary"
import { Button } from "@/components/ui/button"
import { api } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
import { useGet } from "@/lib/api/hooks"
import { type AdminComplaint, type AdminOrder, adminOrderSteps, orderSidesOf } from "@/lib/complaints"
import { formatPrice } from "@/lib/format"
import { formatOrderDate, formatOrderMoment } from "@/lib/orders"

function PairOrder({ order, complaint }: { order: AdminOrder; complaint: AdminComplaint }) {
  const { buyer, master } = orderSidesOf(order, complaint)
  const terms = [
    order.priceMinor === undefined ? "Цена не названа" : formatPrice(order.priceMinor, order.currency),
    order.dueDate ? `срок ${formatOrderDate(order.dueDate)}` : null,
    order.wantedBy ? `желательно к ${formatOrderDate(order.wantedBy)}` : null,
  ].filter((term) => term !== null)
  return (
    <li className="flex flex-col gap-2 rounded-lg border border-border bg-background p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <OrderStateBadge state={order.state} />
        {order.listing ? <span className="font-medium">{order.listing.title}</span> : null}
        <span>{terms.join(" · ")}</span>
      </div>
      <p className="text-muted-foreground">
        Покупатель: {buyer}. Мастер: {master}.
      </p>
      <p className="whitespace-pre-wrap">{order.text}</p>
      <ol className="flex flex-col gap-0.5 text-muted-foreground">
        {adminOrderSteps(order).map((step) => (
          <li key={step.label}>
            <time dateTime={step.at}>{formatOrderMoment(step.at)}</time> — {step.label}
            {step.note ? `. Причина: ${step.note}` : ""}
          </li>
        ))}
      </ol>
    </li>
  )
}

/** What the two people of a complaint have ordered from each other (ADR 0063), read when the administrator asks for it. */
export function ComplaintOrders({ complaint }: { complaint: AdminComplaint }) {
  const [open, setOpen] = useState(false)
  const panel = useId()
  const { data, error, mutate } = useGet(open ? ["complaint-orders", complaint.id] : null, () => api.GET("/v1/admin/complaints/{id}/orders", { params: { path: { id: complaint.id } } }), {
    shouldRetryOnError: false,
    revalidateOnFocus: false,
  })
  if (!complaint.orderCount) return null
  return (
    <div className="flex flex-col gap-2">
      <Button type="button" variant="outline" size="sm" className="w-fit" aria-expanded={open} aria-controls={open ? panel : undefined} onClick={() => setOpen(!open)}>
        {open ? "Скрыть заказы" : `Заказы этих двоих: ${complaint.orderCount}`}
      </Button>
      {open ? (
        <div id={panel}>
          {error ? <LoadFailure message={errorTextOf(error)} onRetry={() => mutate()} /> : null}
          {!data && !error ? <p className="text-sm text-muted-foreground">Загружаем…</p> : null}
          {data ? (
            <ul aria-label="Заказы этих двоих" className="flex flex-col gap-2">
              {data.items.map((order) => (
                <PairOrder key={order.id} order={order} complaint={complaint} />
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
