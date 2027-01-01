"use client"

import Link from "@/components/link"
import { FeedbackForm, useMyFeedback } from "@/components/catalog/feedback-form"
import { PauseNote } from "@/components/catalog/pause-note"
import { Stars } from "@/components/catalog/rating-stars"
import { OrderButton } from "@/components/orders/order-form"
import { readyPriceOf } from "@/lib/format"
import { type Order, mayOrderAgain } from "@/lib/orders"
import { useListingNow, useShowcaseNow } from "@/lib/orders-hooks"

/**
 * What a buyer may do once the order is received (ADR 0064): rate the master right here, while the thing is in the hands, and order again
 * with the words of this order. Nothing for the master, and nothing when the showcase is not on the site any more.
 */
export function AfterOrder({ order }: { order: Order }) {
  const creatorId = order.counterpart.creatorId
  return mayOrderAgain(order) && creatorId ? <Received order={order} creatorId={creatorId} /> : null
}

/**
 * «Заказать снова» with the listing and the showcase as they are now (ADR 0068): the price a ready product goes to work at is the one of
 * today, a listing that has left the showcase is left out, and a master on a pause takes no orders.
 */
function OrderAgain({ order, creatorId, variant }: { order: Order; creatorId: string; variant: "default" | "outline" }) {
  const { data: showcase } = useShowcaseNow(creatorId)
  const { data: listing, error } = useListingNow(order.listing?.id ?? null)
  if (showcase?.ordersPausedUntil) return <PauseNote until={showcase.ordersPausedUntil} />
  const gone = error?.status === 404
  const ordered = order.listing && !gone ? { id: order.listing.id, title: listing?.title ?? order.listing.title, readyPriceMinor: listing ? readyPriceOf(listing) : undefined } : undefined
  return (
    <div className="flex flex-col gap-2">
      <OrderButton creatorId={creatorId} listing={ordered} again={order.text} label="Заказать снова" variant={variant} />
      {gone ? <p className="text-sm text-muted-foreground">Этой позиции больше нет на витрине: запрос уйдёт без неё, со словами прошлого заказа.</p> : null}
    </div>
  )
}

function Received({ order, creatorId }: { order: Order; creatorId: string }) {
  const { data: mine } = useMyFeedback(creatorId)
  return (
    <section aria-label="После заказа" className="flex flex-col gap-4">
      {mine?.canLeave ? (
        <FeedbackForm creatorId={creatorId} title="Оцените мастера" onChanged={() => undefined} />
      ) : null}
      {mine?.feedback ? (
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <span>Ваша оценка мастера:</span>
          <Stars value={mine.feedback.rating} />
          <Link href={`/creators/${creatorId}#feedback`} className="touch-area underline underline-offset-4">
            Открыть отзыв
          </Link>
        </p>
      ) : null}
      <OrderAgain order={order} creatorId={creatorId} variant={mine?.canLeave ? "outline" : "default"} />
    </section>
  )
}
