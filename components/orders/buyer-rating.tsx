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
 * accepted, the master gives 1 to 5 stars (one rating per showcase and buyer, a new one replaces it) or takes them back. A press on a star
 * only chooses it, so a slip of a finger rates nobody. The buyer never sees it.
 */
export function BuyerRating({ order }: { order: Order }) {
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [chosen, setChosen] = useState<number | null>(null)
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
      setChosen(null)
    } catch (error) {
      setFailure(errorTextOf(error))
    } finally {
      setBusy(false)
    }
  }

  const stored = order.myBuyerRating ?? 0
  const mine = chosen ?? stored
  return (
    <div className="flex flex-col gap-1 text-sm">
      <p className="text-muted-foreground">{buyerRatingText(order)}</p>
      {order.acceptedAt ? (
        <div className="flex flex-wrap items-center">
          <span className="mr-2 max-sm:w-full">Ваша оценка покупателю:</span>
          {STARS.map((star) => (
            <button
              key={star}
              type="button"
              disabled={busy}
              aria-label={`Оценить покупателя на ${star} из 5`}
              aria-pressed={mine === star}
              onClick={() => setChosen(star)}
              className="flex size-8 items-center justify-center rounded-md transition-colors hover:bg-muted pointer-coarse:size-11"
            >
              <Star aria-hidden className={cn("size-5", star <= mine ? "fill-amber-400 text-amber-600 dark:text-amber-400" : "text-muted-foreground")} />
            </button>
          ))}
          {chosen !== null && chosen !== stored ? (
            <Button type="button" size="sm" className="ml-2" disabled={busy} onClick={() => void change(chosen)}>
              Сохранить оценку
            </Button>
          ) : null}
          {stored > 0 && mine === stored ? (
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
