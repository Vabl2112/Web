"use client"

import { CreatorCard } from "@/components/catalog/creator-card"
import { EmptyState, MoreButton } from "@/components/catalog/more-button"
import { WriteButton } from "@/components/messaging/write-button"
import { api } from "@/lib/api/client"
import type { Page } from "@/lib/api/hooks"
import { unwrap } from "@/lib/api/hooks"
import { type CatalogQuery, type CreatorSummary, continuedHref, creatorsApiQuery } from "@/lib/catalog"
import { useMore } from "@/lib/use-more"

/**
 * The showcases of a page: the first page came from the server, "Show more" reads the next ones with the same filters. One on a row on a
 * phone and a laptop, two on a row of a tablet, where one card on a row was mostly empty space around a large avatar.
 */
export function CreatorList({ initial, query }: { initial: Page<CreatorSummary>; query: CatalogQuery }) {
  const { items, cursor, hasMore, loading, failure, loadMore } = useMore(initial, (cursor) =>
    unwrap(api.GET("/v1/creators", { params: { query: { ...creatorsApiQuery(query), cursor } } })),
  )
  if (items.length === 0) return <EmptyState>Ничего не нашлось. Попробуйте другой запрос или категорию.</EmptyState>
  return (
    <div className="flex flex-col gap-6">
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-1">
        {items.map((creator) => (
          <li key={creator.id}>
            <CreatorCard creator={creator} action={<WriteButton creatorId={creator.id} variant="outline" className="flex-1 @2xl:flex-none" />} />
          </li>
        ))}
      </ul>
      <MoreButton hasMore={hasMore} loading={loading} failure={failure} href={continuedHref("/creators", query, cursor)} onMore={loadMore} />
    </div>
  )
}
