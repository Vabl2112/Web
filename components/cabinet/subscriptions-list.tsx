"use client"

import { CityLink } from "@/components/city-link"
import { CreatorCard } from "@/components/catalog/creator-card"
import { MoreButton } from "@/components/catalog/more-button"
import { SubscribeButton } from "@/components/catalog/subscribe-button"
import { LoadFailure } from "@/components/load-failure"
import { Button } from "@/components/ui/button"
import { api } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
import { type Page, unwrap, useKnown } from "@/lib/api/hooks"
import type { CreatorSummary } from "@/lib/catalog"
import { MY_SUBSCRIPTIONS } from "@/lib/reads"
import { useMore } from "@/lib/use-more"

const readPage = (cursor?: string) => unwrap(api.GET("/v1/me/subscriptions", { params: { query: { cursor } } }))

function NoSubscriptions() {
  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-border p-8 text-center">
      <p className="text-muted-foreground">Вы пока ни на кого не подписаны. Подпишитесь на мастера, и его посты будут первыми в ленте.</p>
      <Button asChild variant="outline">
        <CityLink href="/creators">Найти мастеров</CityLink>
      </Button>
    </div>
  )
}

/** The showcases of the first page and the next ones; a showcase one has just left stays in the list, so it can be followed again. */
function SubscriptionPages({ initial }: { initial: Page<CreatorSummary> }) {
  const { items, hasMore, loading, failure, loadMore } = useMore(MY_SUBSCRIPTIONS.key as string, initial, readPage)
  if (items.length === 0) return <NoSubscriptions />
  return (
    <div className="flex flex-col gap-6">
      <ul className="flex flex-col gap-4">
        {items.map((creator) => (
          <li key={creator.id}>
            <CreatorCard creator={creator} action={<SubscribeButton creatorId={creator.id} initialCount={0} initialSubscribed compact />} />
          </li>
        ))}
      </ul>
      <MoreButton hasMore={hasMore} loading={loading} failure={failure} onMore={loadMore} />
    </div>
  )
}

function Subscriptions() {
  const { data, error, mutate } = useKnown(MY_SUBSCRIPTIONS)
  if (error) return <LoadFailure message={errorTextOf(error)} onRetry={() => mutate()} />
  if (!data) return <p className="text-sm text-muted-foreground">Загружаем…</p>
  // A first page read anew (the person followed somebody elsewhere) starts the list again.
  return <SubscriptionPages key={data.items.map((creator) => creator.id).join(" ")} initial={data} />
}

/** "Подписки" of the cabinet, for a buyer and a master alike: the showcases the person follows (ADR 0025), the newest published first. */
export function SubscriptionsList() {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-2xl font-semibold">Подписки</h2>
      <Subscriptions />
    </section>
  )
}
