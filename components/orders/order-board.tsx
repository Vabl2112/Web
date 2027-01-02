"use client"

import Link from "@/components/link"
import { MoreButton } from "@/components/catalog/more-button"
import { CityLink } from "@/components/city-link"
import { LoadFailure } from "@/components/load-failure"
import { OrderHints } from "@/components/orders/order-hints"
import { OrderSummary } from "@/components/orders/order-summary"
import { Button } from "@/components/ui/button"
import { WaitingCount } from "@/components/waiting-count"
import { sectionTabClass } from "@/components/section-nav"
import { errorTextOf } from "@/lib/api/errors"
import { useSession } from "@/lib/auth/session"
import { useKnownFeatures } from "@/lib/features"
import { LIST_TABS, type OrderListState, type OrderRole, ROLE_TABS, orderListHref, parseOrderRole, waitingOrdersOf } from "@/lib/orders"
import { useOrderCounters, useOrderList } from "@/lib/orders-hooks"

function Empty({ role, state }: { role: OrderRole; state: OrderListState }) {
  if (state === "CLOSED") return <p className="text-sm text-muted-foreground">Завершённых заказов пока нет.</p>
  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-border p-8 text-center">
      <p className="text-muted-foreground">
        {role === "BUYER"
          ? "Активных заказов нет. Выберите мастера или позицию и нажмите «Заказать»."
          : "Активных заказов нет. Запросы покупателей появятся здесь, а предложить заказ можно в переписке."}
      </p>
      {role === "BUYER" ? (
        <Button asChild variant="outline">
          <CityLink href="/listings">Услуги и товары</CityLink>
        </Button>
      ) : null}
    </div>
  )
}

function OrderPages({ role, state }: { role: OrderRole; state: OrderListState }) {
  const { items, error, isLoading, hasMore, loadingMore, loadMore, reread } = useOrderList(role, state)
  if (error && items.length === 0) return <LoadFailure message={errorTextOf(error)} onRetry={() => reread()} />
  if (isLoading) return <p className="text-sm text-muted-foreground">Загружаем…</p>
  // The hints come together with the list: shown before it, they were pushed down by it.
  if (items.length === 0) {
    return (
      <>
        <Empty role={role} state={state} />
        <OrderHints />
      </>
    )
  }
  return (
    <div className="flex flex-col gap-6">
      <ul className="flex flex-col gap-4">
        {items.map((order) => (
          <li key={order.id}>
            <OrderSummary order={order} href={`/cabinet/orders/${order.id}`} />
          </li>
        ))}
      </ul>
      <MoreButton hasMore={hasMore} loading={loadingMore} failure={null} onMore={() => void loadMore()} />
      <OrderHints />
    </div>
  )
}

/**
 * "Заказы" of the cabinet (ADR 0029): what the person ordered and, for a master, what was ordered from them; the active ones and the
 * closed ones. A buyer has only the first: nobody orders from a person without a showcase.
 */
export function OrderBoard({ role: requested, state }: { role: string | undefined; state: OrderListState }) {
  const features = useKnownFeatures()
  const orders = features?.orders ?? false
  const { account, isCreator } = useSession()
  const { data: counters } = useOrderCounters(orders && account !== null)
  if (features === undefined) return <p className="text-sm text-muted-foreground">Загружаем…</p>
  if (!orders) return <p className="text-sm text-muted-foreground">Заказы пока недоступны.</p>
  if (account === null) return null
  const role = isCreator ? parseOrderRole(requested, true) : "BUYER"
  const waiting = waitingOrdersOf(counters)

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-2xl font-semibold">Заказы</h2>
      {isCreator ? (
        <nav aria-label="Чьи заказы" className="flex gap-1 border-b border-border">
          {(["CREATOR", "BUYER"] as const).map((option) => (
            <Link key={option} href={orderListHref(option, state)} className={sectionTabClass(option === role)} aria-current={option === role ? "page" : undefined}>
              <span>
                {ROLE_TABS[option]}
                <WaitingCount count={waiting.find((side) => side.role === option)?.count} />
              </span>
            </Link>
          ))}
        </nav>
      ) : null}
      <nav aria-label="Состояние заказов" className="flex gap-2">
        {(["ACTIVE", "CLOSED"] as const).map((option) => (
          <Button key={option} asChild size="sm" variant={option === state ? "default" : "outline"}>
            <Link href={orderListHref(role, option)} aria-current={option === state ? "page" : undefined}>
              {LIST_TABS[option]}
            </Link>
          </Button>
        ))}
      </nav>
      <OrderPages key={`${role}-${state}`} role={role} state={state} />
    </section>
  )
}
