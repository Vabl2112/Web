"use client"

import Link from "@/components/link"
import { LoadFailure } from "@/components/load-failure"
import { ADMIN_PREFIX } from "@/lib/admin-hooks"
import { api } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
import { useGet } from "@/lib/api/hooks"
import { quickReviewsText } from "@/lib/metrics"
import { formatOrderMoment } from "@/lib/orders"

/** The showcases whose reviews come too soon after the orders (ADR 0066): a hint where to look, the site does nothing by itself. */
export function QuickReviews() {
  const { data, error, mutate } = useGet(`${ADMIN_PREFIX}quick-reviews`, () => api.GET("/v1/admin/quick-feedback"), { shouldRetryOnError: false, revalidateOnFocus: false })
  return (
    <section aria-labelledby="quick-reviews" className="flex flex-col gap-4">
      <h2 id="quick-reviews" className="text-xl font-semibold">
        Отзывы сразу после заказа
      </h2>
      <p className="max-w-prose text-sm text-muted-foreground">
        Витрины, у которых за 90 дней хотя бы два отзыва пришли меньше чем через час после запроса заказа. Так выглядит накрутка, но бывает и продажа на ярмарке: посмотрите сами.
      </p>
      {error ? <LoadFailure message={errorTextOf(error)} onRetry={() => mutate()} /> : null}
      {!data && !error ? <p className="text-sm text-muted-foreground">Загружаем…</p> : null}
      {data?.items.length === 0 ? <p className="text-sm">Таких витрин нет.</p> : null}
      {data && data.items.length > 0 ? (
        <ul className="flex flex-col divide-y divide-border rounded-xl border border-border text-sm">
          {data.items.map((item) => (
            <li key={item.creatorId} className="flex flex-col gap-1 p-4">
              <Link href={`/admin/moderation/${item.creatorId}`} className="w-fit font-medium underline underline-offset-4">
                {item.displayName ?? "Витрина без названия"}
              </Link>
              <span>{quickReviewsText(item)}</span>
              <span className="text-muted-foreground">
                Последний <time dateTime={item.lastAt}>{formatOrderMoment(item.lastAt)}</time>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
