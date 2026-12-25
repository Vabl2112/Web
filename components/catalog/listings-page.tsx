import { cache } from "react"
import type { Metadata } from "next"
import { FilterPanel } from "@/components/catalog/filter-panel"
import { FoundMasters } from "@/components/catalog/found"
import { ActiveFilters, ListingFilters, listingFilterCount } from "@/components/catalog/listing-filters"
import { ListingList } from "@/components/catalog/listing-list"
import { LiveSearch } from "@/components/catalog/live-search"
import { ListStart } from "@/components/catalog/more-button"
import { Nothing } from "@/components/catalog/nothing"
import { SectionShell } from "@/components/catalog/page-shell"
import { ListingSortSelect } from "@/components/catalog/sort-select"
import { ViewToggle } from "@/components/catalog/view-toggle"
import { TenderInvite } from "@/components/tenders/tender-invite"
import { unwrap } from "@/lib/api/answers"
import { serverApi } from "@/lib/api/server"
import { catalogHref, closestApiQuery, creatorsApiQuery, droppedText, facetsApiQuery, listingsApiQuery } from "@/lib/catalog"
import { type CatalogPageProps, addressKey, pageFrom, readAddress } from "@/lib/catalog-page"
import { listingCountText } from "@/lib/format"
import { nobodyWorksIn } from "@/lib/masters-of"
import { noListingsText } from "@/lib/search"
import { sectionMetadata } from "@/lib/seo"

const SECTION = "/listings"

/** The price is typed: on a phone the sheet of the filters stays open while it applies, for the second bound. */
const PRICE_PARAMS = ["priceMin", "priceMax"] as const

/** How many masters an empty search of the services and goods offers instead. */
const MASTERS = 4

const load = cache(async (key: string) => {
  const address = await readAddress(SECTION, key)
  const { query, cursor } = address
  const page = await pageFrom(SECTION, address, unwrap(serverApi.GET("/v1/listings", { params: { query: { ...listingsApiQuery(query), cursor } } })))
  return { ...address, page }
})

export async function listingsMetadata(props: CatalogPageProps): Promise<Metadata> {
  const { page, ...address } = await load(await addressKey(props))
  return sectionMetadata(SECTION, { ...address, empty: page.total === 0 })
}

/**
 * Services and goods as the page of goods of the first web: the filters in a sidebar on the left (in a sheet below a laptop), the search,
 * the order and the toggle of the view on top, the chips of what is set with the count of what is found, and the cards three on a row.
 * The city is chosen with the button of the header, and in the sheet too. All of them, or those of a category
 * (`/listings/category/ceramics/tableware`).
 */
export async function ListingsPage(props: CatalogPageProps) {
  const { query, cursor, categories, page } = await load(await addressKey(props))
  // The counts of the options of the features are only asked for a chosen category: the features are hers (ADR 0023). Nothing found with
  // the filters: the closest listings, with some filters dropped, so the search does not end empty (ADR 0032). They are a suggestion, so
  // a failure only leaves them out; without filters there is nothing to drop.
  // The same words may be the name or the trade of a master, and a category where nobody works yet promises no answers (ADR 0061).
  const nothing = page.total === 0
  const [facets, closest, masters, nobody] = await Promise.all([
    query.category ? unwrap(serverApi.GET("/v1/listings/facets", { params: { query: facetsApiQuery(query) } })) : undefined,
    nothing && listingFilterCount(query) > 0
      ? serverApi.GET("/v1/listings/closest", { params: { query: closestApiQuery(query) } }).then(({ data }) => data)
      : undefined,
    nothing && query.q
      ? serverApi.GET("/v1/creators", { params: { query: { ...creatorsApiQuery({ q: query.q, cityId: query.cityId }), limit: MASTERS } } }).then(({ data }) => data)
      : undefined,
    nothing && nobodyWorksIn(query.category),
  ])
  const nearby = closest && closest.items.length > 0 ? closest : undefined
  return (
    <SectionShell section={SECTION} categories={categories} query={query}>
      <div className="flex flex-col gap-6 lg:flex-row lg:gap-8">
        {/* The column moves with the page, not on its own: a scroll inside the scroll of the page hid its bottom and caught the wheel. */}
        <aside aria-label="Фильтры" className="hidden w-64 shrink-0 pb-4 lg:block">
          <ListingFilters categories={categories} query={query} facets={facets} />
        </aside>
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <div className="flex items-center gap-2">
            <LiveSearch basePath={SECTION} query={query} placeholder="Поиск услуг и товаров" />
            <div className="ml-auto flex items-center gap-2">
              <div className="hidden sm:block">
                <ListingSortSelect query={query} />
              </div>
              <div className="hidden sm:block">
                <ViewToggle basePath={SECTION} query={query} />
              </div>
              <FilterPanel active={listingFilterCount(query)} hiddenFrom="lg" stayOpenFor={PRICE_PARAMS}>
                <div className="sm:hidden">
                  <ListingSortSelect query={query} className="w-full" />
                </div>
                <ListingFilters categories={categories} query={query} facets={facets} withCity />
              </FilterPanel>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ActiveFilters categories={categories} query={query} />
            <p className="ml-auto text-sm text-muted-foreground" aria-live="polite">
              Найдено {listingCountText(page.total)}
            </p>
          </div>
          {masters && masters.items.length > 0 ? (
            <FoundMasters
              title="Нашлось среди мастеров"
              items={masters.items}
              query={query}
              more={masters.nextCursor ? { href: catalogHref("/creators", { q: query.q, cityId: query.cityId, cityName: query.cityName }), label: "Все найденные мастера" } : undefined}
            />
          ) : null}
          {nearby ? (
            <section aria-label="Близкие результаты" data-view-source="SIMILAR" className="flex flex-col gap-3">
              <h2 className="text-lg font-semibold text-foreground">Похожее на ваш запрос</h2>
              <p className="text-sm text-muted-foreground">
                Точных совпадений нет, вот близкое{nearby.dropped.length > 0 ? `: без учёта ${droppedText(nearby.dropped)}` : ""}.
              </p>
              {/* All of the closest come at once: the list has no further pages. */}
              <ListingList key={`closest-${catalogHref(SECTION, query)}`} initial={{ items: nearby.items }} query={query} withSidebar />
            </section>
          ) : (
            <>
              <h2 className="sr-only">Список услуг и товаров</h2>
              {cursor ? <ListStart href={catalogHref(SECTION, query)} /> : null}
              {nothing ? (
                <Nothing
                  text={noListingsText(query)}
                  ways={[
                    ...(listingFilterCount(query) > 0 ? [{ href: SECTION, label: "Все услуги и товары", exact: true }] : []),
                    ...(nobody ? [{ href: "/cabinet", label: "Стать здесь первым мастером" }] : []),
                  ]}
                />
              ) : (
                <ListingList key={`${catalogHref(SECTION, query)}#${cursor ?? ""}`} initial={page} query={query} withSidebar />
              )}
            </>
          )}
          {nobody ? null : <TenderInvite />}
        </div>
      </div>
    </SectionShell>
  )
}
