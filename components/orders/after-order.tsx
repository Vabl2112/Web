"use client"

import Link from "@/components/link"
import { FeedbackForm, useMyFeedback } from "@/components/catalog/feedback-form"
import { Stars } from "@/components/catalog/rating-stars"
import { OrderButton } from "@/components/orders/order-form"
import { type Order, mayOrderAgain } from "@/lib/orders"

/**
 * What a buyer may do once the order is received (ADR 0064): rate the master right here, while the thing is in the hands, and order again
 * with the words of this order. Nothing for the master, and nothing when the showcase is not on the site any more.
 */
export function AfterOrder({ order }: { order: Order }) {
  const creatorId = order.counterpart.creatorId
  return mayOrderAgain(order) && creatorId ? <Received order={order} creatorId={creatorId} /> : null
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
      <OrderButton creatorId={creatorId} listing={order.listing} again={order.text} label="Заказать снова" variant={mine?.canLeave ? "outline" : "default"} />
    </section>
  )
}
