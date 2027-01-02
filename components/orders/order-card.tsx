"use client"

import Link from "@/components/link"
import { NotForYou } from "@/components/auth/not-for-you"
import { LoadFailure } from "@/components/load-failure"
import { useChat } from "@/components/messaging/chat-provider"
import { AfterOrder } from "@/components/orders/after-order"
import { BuyerRating } from "@/components/orders/buyer-rating"
import { OrderHints } from "@/components/orders/order-hints"
import { OrderBadge, OverdueBadge, orderTermsOf } from "@/components/orders/order-summary"
import { OrderSteps } from "@/components/orders/order-steps"
import { PushOffer } from "@/components/push-offer"
import { Button } from "@/components/ui/button"
import { useSeenNotices } from "@/hooks/use-push"
import { errorTextOf } from "@/lib/api/errors"
import { useKnownFeatures } from "@/lib/features"
import { counterpartName } from "@/lib/messaging"
import { formatOrderMoment, historyOf, orderTitleOf, waitingText, waitsForOther } from "@/lib/orders"
import { useOrder } from "@/lib/orders-hooks"
import { TENDERS_PATH } from "@/lib/tenders"
import { useTimeZone } from "@/lib/use-time-zone"

/** The card of an order (ADR 0029): the state, the other side, the terms, the history, the rating of the buyer and the caller's steps. */
export function OrderCard({ id }: { id: string }) {
  const features = useKnownFeatures()
  const { orders = false, messaging = false, tenders = false } = features ?? {}
  const chat = useChat()
  const { data: order, error, mutate } = useOrder(orders ? id : null)
  const timeZone = useTimeZone()
  useSeenNotices(orders ? `order-${id}` : null)
  if (features === undefined) return <p className="text-sm text-muted-foreground">Загружаем…</p>
  if (!orders) return <p className="text-sm text-muted-foreground">Заказы пока недоступны.</p>
  if (error?.status === 404 || error?.status === 400) return <NotForYou message="Заказ не найден." path={`/cabinet/orders/${id}`} />
  // A reading that failed on the return to the tab leaves the page as it was: a step may be half filled in.
  if (error && !order) return <LoadFailure message={errorTextOf(error)} onRetry={() => mutate()} />
  if (!order) return <p className="text-sm text-muted-foreground">Загружаем…</p>

  const waiting = waitingText(order, timeZone)
  const terms = orderTermsOf(order)
  const other = order.counterpart
  // The administration has hidden the showcase of a master who is still here: its pages are gone, and who pays directly should know.
  const hiddenShowcase = order.myRole === "BUYER" && !other.deleted && other.creatorId === undefined
  return (
    <section className="flex flex-col gap-5">
      <Link href="/cabinet/orders" className="touch-area w-fit text-sm text-muted-foreground underline-offset-4 hover:underline">
        ← Все заказы
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-2xl font-semibold">{orderTitleOf(order)}</h2>
        <OrderBadge order={order} />
        <OverdueBadge order={order} />
      </div>
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
        <dt className="text-muted-foreground">{order.myRole === "BUYER" ? "Мастер" : "Покупатель"}</dt>
        <dd>
          {other.creatorId ? (
            <Link href={`/creators/${other.creatorId}`} className="underline underline-offset-4">
              {counterpartName(other)}
            </Link>
          ) : (
            counterpartName(other)
          )}
        </dd>
        {order.listing ? (
          <>
            <dt className="text-muted-foreground">Позиция</dt>
            <dd>
              {other.deleted || hiddenShowcase ? (
                order.listing.title
              ) : (
                <Link href={`/listings/${order.listing.id}`} className="underline underline-offset-4">
                  {order.listing.title}
                </Link>
              )}
            </dd>
          </>
        ) : null}
        {order.tenderId && tenders ? (
          <>
            <dt className="text-muted-foreground">Заявка</dt>
            <dd>
              <Link href={`${TENDERS_PATH}/${order.tenderId}`} className="underline underline-offset-4">
                Открыть заявку на бирже
              </Link>
            </dd>
          </>
        ) : null}
        {terms.length > 0 ? (
          <>
            <dt className="text-muted-foreground">Условия</dt>
            <dd className="first-letter:uppercase">{terms.join(" · ")}</dd>
          </>
        ) : null}
      </dl>
      <p className="whitespace-pre-wrap">{order.text}</p>
      {waiting ? <p className="font-medium">{waiting}</p> : null}
      {waiting && hiddenShowcase && !other.suspended ? (
        <p className="text-sm text-muted-foreground">Витрина мастера сейчас скрыта администрацией. Отвечать по заказу и в переписке мастер может.</p>
      ) : null}
      {waitsForOther(order) ? <PushOffer text="Сообщить о новостях заказа?" className="max-w-xl" /> : null}
      <BuyerRating order={order} />
      <OrderSteps order={order} size="default" />
      <AfterOrder order={order} />
      {order.tenderId && tenders && order.myRole === "BUYER" && order.state === "CANCELLED" ? (
        <Button asChild className="w-fit">
          <Link href={`${TENDERS_PATH}/${order.tenderId}`}>Вернуться к заявке</Link>
        </Button>
      ) : null}
      {messaging ? (
        <Button type="button" variant="outline" className="w-fit" onClick={() => chat.open(order.conversationId)}>
          Открыть переписку
        </Button>
      ) : null}
      <section aria-label="История заказа" className="flex flex-col gap-2">
        <h3 className="font-semibold">История</h3>
        <ol className="flex flex-col gap-2 text-sm">
          {historyOf(order).map((event) => (
            <li key={`${event.label}-${event.at}`} className="flex flex-col">
              <span>
                <time dateTime={event.at} className="text-muted-foreground">
                  {formatOrderMoment(event.at, timeZone)}
                </time>{" "}
                — {event.label}
              </span>
              {event.note ? <span className="text-muted-foreground">Причина: {event.note}</span> : null}
            </li>
          ))}
        </ol>
      </section>
      <OrderHints />
    </section>
  )
}
