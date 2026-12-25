import { cache } from "react"
import type { Metadata } from "next"
import { CityFilter } from "@/components/catalog/city-filter"
import { CreatorList } from "@/components/catalog/creator-list"
import { FilterPanel } from "@/components/catalog/filter-panel"
import { CategoryChips } from "@/components/catalog/filters"
import { FoundListings, FoundMasters } from "@/components/catalog/found"
import { LiveSearch } from "@/components/catalog/live-search"
import { ListStart } from "@/components/catalog/more-button"
import { Nothing } from "@/components/catalog/nothing"
import { SectionShell } from "@/components/catalog/page-shell"
import { SortSelect } from "@/components/catalog/sort-select"
import { TenderInvite } from "@/components/tenders/tender-invite"
import { unwrap } from "@/lib/api/answers"
import { serverApi } from "@/lib/api/server"
import { type CatalogQuery, catalogHref, creatorsApiQuery, filterCount, listingsApiQuery } from "@/lib/catalog"
import { type CatalogPageProps, addressKey, pageFrom, readAddress } from "@/lib/catalog-page"
import { nobodyWorksIn } from "@/lib/masters-of"
import { noMastersText } from "@/lib/search"
import { sectionMetadata } from "@/lib/seo"

const SECTION = "/creators"

const load = cache(async (key: string) => {
  const address = await readAddress(SECTION, key)
  const page = await pageFrom(
    SECTION,
    address,
    unwrap(serverApi.GET("/v1/creators", { params: { query: { ...creatorsApiQuery(address.query), cursor: address.cursor } } })),
  )
  return { ...address, page }
})

export async function creatorsMetadata(props: CatalogPageProps): Promise<Metadata> {
  const { page, ...address } = await load(await addressKey(props))
  return sectionMetadata(SECTION, { ...address, empty: page.items.length === 0 })
}

/** How many masters of other cities, and how many listings, an empty list offers instead. */
const ELSEWHERE = 6
const GOODS = 8

/**
 * A list of masters with nobody in it (ADR 0061): it says what is not there, then shows what is: the listings that the same words find, and
 * the masters of the other cities when the city was the reason. All of it is a suggestion, so a failure only leaves it out.
 */
async function NoMasters({ query }: { query: CatalogQuery }) {
  const anywhere = { ...query, cityId: undefined, cityName: undefined }
  const [goods, others, nobody] = await Promise.all([
    query.q ? serverApi.GET("/v1/listings", { params: { query: { ...listingsApiQuery({ q: query.q, cityId: query.cityId }), limit: GOODS } } }).then(({ data }) => data) : undefined,
    query.cityId ? serverApi.GET("/v1/creators", { params: { query: { ...creatorsApiQuery(anywhere), limit: ELSEWHERE } } }).then(({ data }) => data) : undefined,
    nobodyWorksIn(query.category),
  ])
  const everywhere = others && others.items.length > 0
  return (
    <>
      <Nothing
        text={noMastersText(query)}
        ways={[
          ...(query.category || query.q ? [{ href: SECTION, label: "Все мастера" }] : []),
          ...(nobody ? [{ href: "/cabinet", label: "Стать здесь первым мастером" }] : []),
        ]}
      />
      {goods && goods.items.length > 0 ? (
        <FoundListings
          title="Нашлось в услугах и товарах"
          items={goods.items}
          query={query}
          more={goods.nextCursor ? { href: catalogHref("/listings", { q: query.q, cityId: query.cityId, cityName: query.cityName }), label: "Все найденные услуги и товары" } : undefined}
        />
      ) : null}
      {everywhere ? (
        <FoundMasters title="В других городах" items={others.items} query={anywhere} more={{ href: catalogHref(SECTION, anywhere), label: "Показать все города" }} />
      ) : null}
      {nobody ? null : <TenderInvite />}
    </>
  )
}

/** The masters: all of them (`/creators`) or of one category (`/creators/category/ceramics`). */
export async function CreatorsPage(props: CatalogPageProps) {
  const { query, cursor, categories, page } = await load(await addressKey(props))
  return (
    <SectionShell section={SECTION} categories={categories} query={query}>
      {/* As the list of masters of the first prototype: the search and the order in one row, the categories under it. The
          city is chosen with the button of the header; on a phone, where the search takes the row, it is in the sheet of the filters. */}
      <div className="flex items-center gap-2 sm:justify-between sm:gap-4">
        <LiveSearch basePath={SECTION} query={query} placeholder="Имя, занятие или тег" />
        <div className="flex items-center gap-2">
          <div className="hidden sm:block">
            <SortSelect basePath={SECTION} query={query} />
          </div>
          <FilterPanel active={filterCount(query)}>
            <SortSelect basePath={SECTION} query={query} className="w-full" />
            <CategoryChips categories={categories} basePath={SECTION} query={query} />
            <CityFilter basePath={SECTION} query={query} />
          </FilterPanel>
        </div>
      </div>
      <div className="hidden sm:block">
        <CategoryChips categories={categories} basePath={SECTION} query={query} />
      </div>
      <h2 className="sr-only">Список мастеров</h2>
      {cursor ? <ListStart href={catalogHref(SECTION, query)} /> : null}
      {page.items.length === 0 ? (
        <NoMasters query={query} />
      ) : (
        <>
          <CreatorList key={`${catalogHref(SECTION, query)}#${cursor ?? ""}`} initial={page} query={query} />
          <TenderInvite />
        </>
      )}
    </SectionShell>
  )
}
