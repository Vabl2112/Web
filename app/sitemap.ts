import type { MetadataRoute } from "next"
import type { components } from "@/lib/api/schema"
import { serverApi } from "@/lib/api/server"
import { type Category, catalogPath } from "@/lib/catalog"
import type { SectionPath } from "@/lib/seo"
import { siteOrigin } from "@/lib/site"

type Entry = components["schemas"]["SitemapEntry"]

/** The newest change of [entries]; nothing when there are none. ISO dates in UTC sort as text. */
function newestOf(entries: Entry[]): string | undefined {
  return entries.reduce<string | undefined>((newest, { changedAt }) => (newest === undefined || changedAt > newest ? changedAt : newest), undefined)
}

/** The pages of [section] for the categories and subcategories that have something in them; [inside] gives what a page lists. */
function categoryPages(section: SectionPath, categories: Category[], inside: (id: string) => { has: boolean; changed?: string }): { path: string; changed?: string }[] {
  return categories.flatMap((category) => [
    { path: catalogPath(section, { category }), ...inside(category.id) },
    // Masters are listed by a category only.
    ...(section === "/creators" ? [] : category.children.map((subcategory) => ({ path: catalogPath(section, { category, subcategory }), ...inside(subcategory.id) }))),
  ]).flatMap(({ has, path, changed }) => (has ? [{ path, changed }] : []))
}

/**
 * The public pages for the search engines (ADR 0051): the sections, their categories that are not empty, every visible showcase and every
 * public listing, each with the time of its last change. Read anew at each request; when the API does not answer, the sections are left.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [origin, content, list] = await Promise.all([
    siteOrigin(),
    serverApi.GET("/v1/sitemap").then(({ data }) => data).catch(() => undefined),
    serverApi.GET("/v1/categories").then(({ data }) => data).catch(() => undefined),
  ])
  const { creators, listings, workCategoryIds } = content ?? { creators: [], listings: [], workCategoryIds: [] }
  const categories = list?.items ?? []
  const works = new Set(workCategoryIds)
  const of = (entries: Entry[]) => (id: string) => {
    const inside = entries.filter((entry) => entry.categoryId === id || entry.subcategoryId === id)
    return { has: inside.length > 0, changed: newestOf(inside) }
  }
  const pages: { path: string; changed?: string }[] = [
    { path: "/", changed: newestOf([...creators, ...listings]) },
    { path: "/creators", changed: newestOf(creators) },
    { path: "/listings", changed: newestOf(listings) },
    { path: "/gallery" },
    { path: "/terms" },
    { path: "/privacy" },
    ...categoryPages("/creators", categories, of(creators)),
    ...categoryPages("/listings", categories, of(listings)),
    ...categoryPages("/gallery", categories, (id) => ({ has: works.has(id) })),
    ...creators.map((entry) => ({ path: `/creators/${entry.id}`, changed: entry.changedAt })),
    ...listings.map((entry) => ({ path: `/listings/${entry.id}`, changed: entry.changedAt })),
  ]
  return pages.map(({ path, changed }) => ({ url: `${origin}${path}`, ...(changed ? { lastModified: changed } : {}) }))
}
