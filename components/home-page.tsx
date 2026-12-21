import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { Landing } from "@/components/home/landing"
import { SignedInHome } from "@/components/home/signed-in-home"
import { unwrap } from "@/lib/api/answers"
import { serverApi } from "@/lib/api/server"
import { type CatalogStats, catalogHref, parseCatalogQuery } from "@/lib/catalog"
import type { SearchParams } from "@/lib/search-params"
import { statItemsOf } from "@/lib/stats"
import { SESSION_MARKER_COOKIE } from "@/proxy"

/** How many of the newest works the landing reads: the collage and the gallery are taken from them (the masters bring their own, ADR 0036). */
const LANDING_WORKS = 60
/** How many of the best rated masters the landing shows. */
const LANDING_MASTERS = 3
/** How many of the listings most viewed this week the landing shows. */
const POPULAR_LISTINGS = 8

/** The numbers of the platform; the landing is drawn without them when the API does not give them. */
async function landingStats(): Promise<CatalogStats | undefined> {
  try {
    return await unwrap(serverApi.GET("/v1/stats"))
  } catch {
    return undefined
  }
}

/**
 * The front page, as in the first web. A guest gets the landing; a person who has signed in (the marker cookie of a session, read as the
 * router reads it) goes on in the browser: a master to his or her own page, everybody else to the place of the feed. The board of works
 * with a category used to live here, so such an address goes on to `/gallery`.
 */
export async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const query = parseCatalogQuery(await searchParams)
  if (query.categoryId !== undefined || query.subcategoryId !== undefined) {
    redirect(catalogHref("/gallery", { categoryId: query.categoryId, subcategoryId: query.subcategoryId }))
  }
  if ((await cookies()).get(SESSION_MARKER_COOKIE)?.value) return <SignedInHome />
  const cityId = query.cityId
  // The most viewed listings are a suggestion (ADR 0032, level 2) and the categories are ways in: a failure of either read only leaves its
  // part out.
  const [works, candidates, stats, { data: popular }, { data: categories }] = await Promise.all([
    unwrap(serverApi.GET("/v1/gallery", { params: { query: { limit: LANDING_WORKS } } })),
    unwrap(serverApi.GET("/v1/creators", { params: { query: { sort: "RATING", limit: LANDING_MASTERS } } })),
    landingStats(),
    serverApi.GET("/v1/listings/popular", { params: { query: { cityId, limit: POPULAR_LISTINGS } } }),
    serverApi.GET("/v1/categories"),
  ])
  // The order of the API is weighted by the number of feedbacks (ADR 0034) and puts the showcases without feedback last; those are not
  // «Лучшие мастера» and are left out.
  const creators = candidates.items.filter((creator) => creator.rating !== undefined)
  const city = cityId ? { id: cityId, name: query.cityName } : undefined
  return (
    <Landing
      works={works.items}
      creators={creators}
      stats={stats ? statItemsOf(stats) : []}
      popular={popular?.items}
      city={city}
      categories={categories?.items.map(({ id, name }) => ({ id, name }))}
    />
  )
}
