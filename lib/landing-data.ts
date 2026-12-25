import type { api } from "@/lib/api/client"
import { unwrap } from "@/lib/api/answers"
import type { Category, CreatorSummary, GalleryItem } from "@/lib/catalog"
import { isModest, statItemsOf } from "@/lib/stats"

/** How many of the newest works the landing reads: the collage and the gallery are taken from them (the masters bring their own, ADR 0036). */
const LANDING_WORKS = 60
/** How many of the best rated masters the landing shows: a full row, or none. */
export const LANDING_MASTERS = 3
/** How many of the best rated masters the landing reads: they also say in which categories somebody works. */
const KNOWN_MASTERS = 24
/** How many of the listings most viewed this week the landing shows. */
const POPULAR_LISTINGS = 8

/**
 * The masters of the row: the best rated ones when a whole row of them has feedback, else the first ones of the list, which the API puts
 * in the same order with those without feedback last. A row that cannot be filled is left out (ADR 0061).
 */
export function landingMasters(known: CreatorSummary[]): CreatorSummary[] {
  return known.length < LANDING_MASTERS ? [] : known.slice(0, LANDING_MASTERS)
}

/**
 * The categories of the first screen: only the ones where the masters and the newest works that were read come from, so that no way leads
 * into an empty list (ADR 0061). The others are behind «Все категории».
 */
export function landingCategories(
  categories: Category[],
  masters: Pick<CreatorSummary, "category">[],
  works: Pick<GalleryItem, "category">[],
): Pick<Category, "id" | "slug" | "name">[] {
  const inhabited = new Set([...masters, ...works].map((item) => item.category.id))
  return categories.filter((category) => inhabited.has(category.id)).map(({ id, slug, name }) => ({ id, slug, name }))
}

/**
 * What the landing shows besides its texts, read by the server for a guest and by the browser for the preview of the administrator. The
 * numbers, the most viewed listings (ADR 0032, level 2) and the categories only leave their part out when they cannot be read.
 */
export async function readLanding(client: Pick<typeof api, "GET">, cityId?: string) {
  const [works, known, { data: stats }, { data: popular }, { data: categories }] = await Promise.all([
    unwrap(client.GET("/v1/gallery", { params: { query: { limit: LANDING_WORKS } } })),
    unwrap(client.GET("/v1/creators", { params: { query: { sort: "RATING", limit: KNOWN_MASTERS } } })),
    client.GET("/v1/stats"),
    client.GET("/v1/listings/popular", { params: { query: { cityId, limit: POPULAR_LISTINGS } } }),
    client.GET("/v1/categories"),
  ])
  return {
    works: works.items,
    creators: landingMasters(known.items),
    stats: stats ? statItemsOf(stats) : [],
    modestStats: stats !== undefined && isModest(stats),
    popular: popular?.items,
    categories: categories && landingCategories(categories.items, known.items, works.items),
  }
}
