import { cache } from "react"
import type { Metadata } from "next"
import { FilterPanel } from "@/components/catalog/filter-panel"
import { CategoryChips } from "@/components/catalog/filters"
import { GalleryList } from "@/components/catalog/gallery-list"
import { ListStart } from "@/components/catalog/more-button"
import { Nothing } from "@/components/catalog/nothing"
import { SectionShell } from "@/components/catalog/page-shell"
import { unwrap } from "@/lib/api/answers"
import { serverApi } from "@/lib/api/server"
import { type CatalogQuery, catalogHref, filterCount, galleryApiQuery } from "@/lib/catalog"
import { type CatalogPageProps, addressKey, pageFrom, readAddress } from "@/lib/catalog-page"
import { firstMasterWay, nobodyWorksIn } from "@/lib/masters-of"
import { sectionMetadata } from "@/lib/seo"

const SECTION = "/gallery"

const load = cache(async (key: string) => {
  const address = await readAddress(SECTION, key)
  const { query, cursor } = address
  const page = await pageFrom(SECTION, address, unwrap(serverApi.GET("/v1/gallery", { params: { query: { ...galleryApiQuery(query), cursor } } })))
  return { ...address, page }
})

export async function galleryMetadata(props: CatalogPageProps): Promise<Metadata> {
  const { page, ...address } = await load(await addressKey(props))
  return sectionMetadata(SECTION, { ...address, empty: page.items.length === 0 })
}

/** A gallery with nothing in it says whether the category or the whole of it is empty, and where to go on (ADR 0083). */
async function NoWorks({ query }: { query: CatalogQuery }) {
  const nobody = await nobodyWorksIn(query.category)
  return (
    <Nothing
      text={query.category ? "В этой категории пока нет работ." : "Работ пока нет."}
      ways={[...(query.category ? [{ href: SECTION, label: "Все работы" }] : []), ...(nobody ? [firstMasterWay(query.category)] : [])]}
    />
  )
}

/** The works as a board of pictures with the filter of categories on top: all of them, or those of a category (`/gallery/category/ceramics`). */
export async function GalleryPage(props: CatalogPageProps) {
  const { query, cursor, categories, page } = await load(await addressKey(props))
  return (
    <SectionShell section={SECTION} categories={categories} query={query}>
      <div className="hidden sm:block">
        <CategoryChips categories={categories} basePath={SECTION} query={query} withSubcategories />
      </div>
      <FilterPanel active={filterCount(query)}>
        <CategoryChips categories={categories} basePath={SECTION} query={query} withSubcategories />
      </FilterPanel>
      {cursor ? <ListStart href={catalogHref(SECTION, query)} /> : null}
      {page.items.length === 0 ? (
        <NoWorks query={query} />
      ) : (
        <GalleryList key={`${catalogHref(SECTION, query)}#${cursor ?? ""}`} initial={page} query={query} />
      )}
    </SectionShell>
  )
}
