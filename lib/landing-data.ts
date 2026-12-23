import type { api } from "@/lib/api/client"
import { unwrap } from "@/lib/api/answers"
import { statItemsOf } from "@/lib/stats"

/** How many of the newest works the landing reads: the collage and the gallery are taken from them (the masters bring their own, ADR 0036). */
const LANDING_WORKS = 60
/** How many of the best rated masters the landing shows. */
const LANDING_MASTERS = 3
/** How many of the listings most viewed this week the landing shows. */
const POPULAR_LISTINGS = 8

/**
 * What the landing shows besides its texts, read by the server for a guest and by the browser for the preview of the administrator. The
 * numbers, the most viewed listings (ADR 0032, level 2) and the categories only leave their part out when they cannot be read.
 */
export async function readLanding(client: Pick<typeof api, "GET">, cityId?: string) {
  const [works, candidates, { data: stats }, { data: popular }, { data: categories }] = await Promise.all([
    unwrap(client.GET("/v1/gallery", { params: { query: { limit: LANDING_WORKS } } })),
    unwrap(client.GET("/v1/creators", { params: { query: { sort: "RATING", limit: LANDING_MASTERS } } })),
    client.GET("/v1/stats"),
    client.GET("/v1/listings/popular", { params: { query: { cityId, limit: POPULAR_LISTINGS } } }),
    client.GET("/v1/categories"),
  ])
  return {
    works: works.items,
    // The order of the API is weighted by the number of feedbacks (ADR 0034) and puts the showcases without feedback last; those are not
    // «Лучшие мастера» and are left out.
    creators: candidates.items.filter((creator) => creator.rating !== undefined),
    stats: stats ? statItemsOf(stats) : [],
    popular: popular?.items,
    categories: categories?.items.map(({ id, slug, name }) => ({ id, slug, name })),
  }
}
