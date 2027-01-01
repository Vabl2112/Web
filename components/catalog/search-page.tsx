import { FoundListings, FoundMasters } from "@/components/catalog/found"
import { LiveSearch } from "@/components/catalog/live-search"
import { Nothing } from "@/components/catalog/nothing"
import { PageShell } from "@/components/catalog/page-shell"
import { CreatorsRail } from "@/components/feed/feed-rails"
import { TenderInvite } from "@/components/tenders/tender-invite"
import { unwrap } from "@/lib/api/answers"
import { serverApi } from "@/lib/api/server"
import { type CatalogQuery, catalogHref, creatorsApiQuery, listingsApiQuery, parseCatalogQuery } from "@/lib/catalog"
import { listingCountText, quoted } from "@/lib/format"
import { nobodyWorksIn } from "@/lib/masters-of"
import { SEARCH_HINT, SEARCH_PATH } from "@/lib/search"
import type { SearchParams } from "@/lib/search-params"
import { pageMetadata } from "@/lib/seo"

const DESCRIPTION = "Мастера, услуги и вещи в одном поиске."

/** A page of answers is not one for the search engines (ADR 0051). */
export const SEARCH_METADATA = pageMetadata({ title: "Поиск", description: DESCRIPTION, path: SEARCH_PATH, index: false })

/** How many masters and listings the page shows before the way to the whole list of each. */
const MASTERS = 8
const LISTINGS = 12

/** What a search of everything finds: the best masters and the best listings, each with the way to its whole list. */
async function Results({ query }: { query: CatalogQuery & { q: string } }) {
  const [masters, listings] = await Promise.all([
    unwrap(serverApi.GET("/v1/creators", { params: { query: { ...creatorsApiQuery(query), limit: MASTERS } } })),
    unwrap(serverApi.GET("/v1/listings", { params: { query: { ...listingsApiQuery(query), limit: LISTINGS } } })),
  ])
  if (masters.items.length === 0 && listings.items.length === 0) {
    const everywhere = { href: catalogHref(SEARCH_PATH, { q: query.q }), label: "Искать во всех городах", exact: true }
    return (
      <>
        <Nothing
          text={`По запросу ${quoted(query.q)}${query.cityName ? ` в городе ${query.cityName}` : ""} ничего не нашлось. Попробуйте другое слово или посмотрите всё.`}
          ways={[...(query.cityId ? [everywhere] : []), { href: "/creators", label: "Все мастера" }, { href: "/listings", label: "Все услуги и товары" }]}
        />
        {(await nobodyWorksIn(undefined)) ? null : <TenderInvite />}
      </>
    )
  }
  const allMasters = catalogHref("/creators", query)
  // With listings below the masters are one row to swipe, so that a phone shows both; alone they are the cards of their list.
  if (listings.items.length === 0) {
    return (
      <FoundMasters title="Мастера" items={masters.items} query={query} more={masters.nextCursor ? { href: allMasters, label: "Все найденные мастера" } : undefined} />
    )
  }
  return (
    <>
      {masters.items.length > 0 ? <CreatorsRail creators={masters.items} subscribe={false} head={{ title: "Мастера", href: allMasters, more: "Все найденные" }} /> : null}
      <FoundListings
        title="Услуги и товары"
        hint={`Найдено ${listingCountText(listings.total)}`}
        items={listings.items}
        query={query}
        more={listings.nextCursor ? { href: catalogHref("/listings", query), label: "Все найденные услуги и товары" } : undefined}
      />
    </>
  )
}

/**
 * The search of everything (ADR 0061): the header and the front page lead here. A person who looks for a teapot does not know whether it is
 * a master or a thing, and the search of the masters alone used to answer «ничего не нашлось» while the teapot was on sale.
 */
export async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const { q, cityId, cityName } = parseCatalogQuery(await searchParams)
  const query: CatalogQuery = { q, cityId, cityName }
  return (
    <PageShell title="Поиск" description={DESCRIPTION}>
      <LiveSearch basePath={SEARCH_PATH} query={query} placeholder={SEARCH_HINT} focused={q === undefined} />
      {q ? (
        <Results key={catalogHref(SEARCH_PATH, query)} query={{ ...query, q }} />
      ) : (
        <Nothing
          text="Напишите, что ищете: имя мастера, занятие, услугу или вещь."
          ways={[{ href: "/creators", label: "Все мастера" }, { href: "/listings", label: "Все услуги и товары" }]}
        />
      )}
    </PageShell>
  )
}
