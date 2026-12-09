"use client"

import { useState } from "react"
import { Star } from "lucide-react"
import { FormAlert } from "@/components/auth/form-alert"
import { Button } from "@/components/ui/button"
import { expectOk } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
import { type Order, buyerRatingText } from "@/lib/orders"
import { refreshOrders } from "@/lib/orders-hooks"
import { cn } from "@/lib/utils"

const STARS = [1, 2, 3, 4, 5]

/**
 * The rating of the buyer (ADR 0029), only on the master's side. The master sees what masters gave this buyer; once the order was
 * accepted, the master gives 1 to 5 stars (one rating per showcase and buyer, a new one replaces it) or takes them back. The buyer never
 * sees it.
 */
export function BuyerRating({ order }: { order: Order }) {
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  if (order.myRole !== "CREATOR") return null

  const change = async (stars: number | null) => {
    setBusy(true)
    setFailure(null)
    const params = { params: { path: { id: order.id } } }
    try {
      await expectOk(
        stars === null ? api.DELETE("/v1/orders/{id}/buyer-rating", params) : api.PUT("/v1/orders/{id}/buyer-rating", { ...params, body: { stars } }),
      )
      await refreshOrders()
    } catch (error) {
      setFailure(errorTextOf(error))
    } finally {
      setBusy(false)
    }
  }

  const mine = order.myBuyerRating ?? 0
  return (
    <div className="flex flex-col gap-1 text-sm">
      <p className="text-muted-foreground">{buyerRatingText(order)}</p>
      {order.acceptedAt ? (
        <div className="flex flex-wrap items-center gap-1">
          <span>Ваша оценка покупателю:</span>
          {STARS.map((star) => (
            <button
              key={star}
              type="button"
              disabled={busy}
              aria-label={`Оценить покупателя на ${star} из 5`}
              aria-pressed={mine === star}
              onClick={() => void change(star)}
              className="rounded-md p-0.5 transition-colors hover:bg-muted"
            >
              <Star aria-hidden className={cn("size-4", star <= mine ? "fill-amber-400 text-amber-400" : "text-muted-foreground")} />
            </button>
          ))}
          {mine > 0 ? (
            <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => void change(null)}>
              Убрать оценку
            </Button>
          ) : null}
        </div>
      ) : null}
      {failure ? <FormAlert message={failure} /> : null}
    </div>
  )
}
