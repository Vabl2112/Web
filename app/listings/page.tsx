import type { Metadata } from "next"
import { FilterPanel } from "@/components/catalog/filter-panel"
import { ActiveFilters, ListingFilters, listingFilterCount } from "@/components/catalog/listing-filters"
import { ListingList } from "@/components/catalog/listing-list"
import { LiveSearch } from "@/components/catalog/live-search"
import { PageShell } from "@/components/catalog/page-shell"
import { ListingSortSelect } from "@/components/catalog/sort-select"
import { ViewToggle } from "@/components/catalog/view-toggle"
import { TenderInvite } from "@/components/tenders/tender-invite"
import { unwrap } from "@/lib/api/answers"
import { serverApi } from "@/lib/api/server"
import { catalogHref, closestApiQuery, droppedText, facetsApiQuery, listingsApiQuery, parseCatalogQuery } from "@/lib/catalog"
import { listingCountText } from "@/lib/format"
import type { SearchParams } from "@/lib/search-params"

export const metadata: Metadata = { title: "Услуги и товары — EGG" }

/**
 * Services and goods as the page of goods of the first web: the filters in a sidebar on the left (in a sheet below a laptop), the search,
 * the order and the toggle of the view on top, the chips of what is set with the count of what is found, and the cards three on a row.
 * The city is chosen with the button of the header; on a phone, where that button is hidden, it is in the sheet.
 */
/** The price is typed: on a phone the sheet of the filters stays open while it applies, for the second bound. */
const PRICE_PARAMS = ["priceMin", "priceMax"] as const

export default async function ListingsPage({ searchParams }: { searchParams: SearchParams }) {
  const query = parseCatalogQuery(await searchParams)
  // The counts of the options of the features are only asked for a chosen category: the features are hers (ADR 0023).
  const [categories, page, facets] = await Promise.all([
    unwrap(serverApi.GET("/v1/categories")),
    unwrap(serverApi.GET("/v1/listings", { params: { query: listingsApiQuery(query) } })),
    query.categoryId ? unwrap(serverApi.GET("/v1/listings/facets", { params: { query: facetsApiQuery(query) } })) : undefined,
  ])
  // Nothing found with the filters: the closest listings, with some filters dropped, so the search does not end empty (ADR 0032). It is
  // a suggestion, so a failure only leaves it out; without filters there is nothing to drop.
  const closest =
    page.total === 0 && listingFilterCount(query) > 0
      ? (await serverApi.GET("/v1/listings/closest", { params: { query: closestApiQuery(query) } })).data
      : undefined
  const nearby = closest && closest.items.length > 0 ? closest : undefined
  return (
    <PageShell title="Услуги и товары" description="Услуги, готовые вещи и работы на заказ напрямую от мастеров.">
      <div className="flex flex-col gap-6 lg:flex-row lg:gap-8">
        {/* The column moves with the page, not on its own: a scroll inside the scroll of the page hid its bottom and caught the wheel. */}
        <aside aria-label="Фильтры" className="hidden w-64 shrink-0 pb-4 lg:block">
          <ListingFilters categories={categories.items} query={query} facets={facets} />
        </aside>
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <div className="flex items-center gap-2">
            <LiveSearch basePath="/listings" query={query} placeholder="Поиск услуг и товаров" />
            <div className="ml-auto flex items-center gap-2">
              <div className="hidden sm:block">
                <ListingSortSelect query={query} />
              </div>
              <div className="hidden sm:block">
                <ViewToggle basePath="/listings" query={query} />
              </div>
              <FilterPanel active={listingFilterCount(query)} hiddenFrom="lg" stayOpenFor={PRICE_PARAMS}>
                <div className="sm:hidden">
                  <ListingSortSelect query={query} className="w-full" />
                </div>
                <ListingFilters categories={categories.items} query={query} facets={facets} withCity />
              </FilterPanel>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ActiveFilters categories={categories.items} query={query} />
            <p className="ml-auto text-sm text-muted-foreground" aria-live="polite">
              Найдено {listingCountText(page.total)}
            </p>
          </div>
          {nearby ? (
            <section aria-label="Близкие результаты" data-view-source="SIMILAR" className="flex flex-col gap-3">
              <h2 className="text-lg font-semibold text-foreground">Похожее на ваш запрос</h2>
              <p className="text-sm text-muted-foreground">
                Точных совпадений нет, вот близкое{nearby.dropped.length > 0 ? `: без учёта ${droppedText(nearby.dropped)}` : ""}.
              </p>
              {/* All of the closest come at once: the list has no further pages. */}
              <ListingList key={`closest-${catalogHref("/listings", query)}`} initial={{ items: nearby.items }} query={query} withSidebar />
            </section>
          ) : (
            <ListingList key={catalogHref("/listings", query)} initial={page} query={query} withSidebar />
          )}
          <TenderInvite />
        </div>
      </div>
    </PageShell>
  )
}
