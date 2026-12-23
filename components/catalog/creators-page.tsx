import { cache } from "react"
import type { Metadata } from "next"
import { CityFilter } from "@/components/catalog/city-filter"
import { CreatorList } from "@/components/catalog/creator-list"
import { FilterPanel } from "@/components/catalog/filter-panel"
import { CategoryChips } from "@/components/catalog/filters"
import { LiveSearch } from "@/components/catalog/live-search"
import { ListStart } from "@/components/catalog/more-button"
import { SectionShell } from "@/components/catalog/page-shell"
import { SortSelect } from "@/components/catalog/sort-select"
import { TenderInvite } from "@/components/tenders/tender-invite"
import { unwrap } from "@/lib/api/answers"
import { serverApi } from "@/lib/api/server"
import { catalogHref, creatorsApiQuery, filterCount } from "@/lib/catalog"
import { type CatalogPageProps, addressKey, pageFrom, readAddress } from "@/lib/catalog-page"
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

/** The masters: all of them (`/creators`) or of one category (`/creators/category/ceramics`). */
export async function CreatorsPage(props: CatalogPageProps) {
  const { query, cursor, categories, page } = await load(await addressKey(props))
  return (
    <SectionShell section={SECTION} categories={categories} query={query}>
      {/* As the list of masters of the first prototype: the search and the order in one row, the categories as small badges under it. The
          city is chosen with the button of the header; on a phone, where the search takes the row, it is in the sheet of the filters. */}
      <div className="flex items-center gap-2 sm:justify-between sm:gap-4">
        <LiveSearch basePath={SECTION} query={query} placeholder="Имя, занятие или тег" />
        <div className="flex items-center gap-2">
          <div className="hidden sm:block">
            <SortSelect basePath={SECTION} query={query} />
          </div>
          <FilterPanel active={filterCount(query)}>
            <SortSelect basePath={SECTION} query={query} className="w-full" />
            <CategoryChips size="badge" categories={categories} basePath={SECTION} query={query} />
            <CityFilter basePath={SECTION} query={query} />
          </FilterPanel>
        </div>
      </div>
      <div className="hidden sm:block">
        <CategoryChips size="badge" categories={categories} basePath={SECTION} query={query} />
      </div>
      <h2 className="sr-only">Список мастеров</h2>
      {cursor ? <ListStart href={catalogHref(SECTION, query)} /> : null}
      <CreatorList key={`${catalogHref(SECTION, query)}#${cursor ?? ""}`} initial={page} query={query} />
      <TenderInvite />
    </SectionShell>
  )
}
