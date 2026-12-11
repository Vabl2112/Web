import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { Landing } from "@/components/home/landing"
import { SignedInHome } from "@/components/home/signed-in-home"
import { unwrap } from "@/lib/api/answers"
import { serverApi } from "@/lib/api/server"
import { bestMasters } from "@/lib/best-masters"
import { type CatalogStats, catalogHref, parseCatalogQuery } from "@/lib/catalog"
import type { ImageRef } from "@/lib/image-srcset"
import type { SearchParams } from "@/lib/search-params"
import { statItemsOf } from "@/lib/stats"
import { SESSION_MARKER_COOKIE } from "@/proxy"

/** How many of the newest works the landing reads: the collage, the gallery and the covers of the best masters are taken from them. */
const LANDING_WORKS = 60
/** How many of the best rated masters the landing shows. */
const LANDING_MASTERS = 3
/** How many showcases of `sort=RATING` the best masters are chosen from by the weighted rating (`bestMasters`). */
const MASTER_CANDIDATES = 24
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
 * The first work of each master, the cover of the tile. The newest works of the gallery seldom hold one of the best masters, so the tile
 * used to stay empty; a failed read leaves that master to the avatar.
 */
async function coversOf(ids: string[]): Promise<Record<string, ImageRef>> {
  const covers: Record<string, ImageRef> = {}
  await Promise.all(
    ids.map(async (id) => {
      const { data } = await serverApi.GET("/v1/creators/{id}/portfolio-items", { params: { path: { id }, query: { limit: 1 } } })
      const first = data?.items[0]
      if (first) covers[id] = first.image
    }),
  )
  return covers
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
  // The most viewed listings are a suggestion (ADR 0032, level 2): a failure of that read only leaves the rail out.
  const [works, candidates, stats, { data: popular }] = await Promise.all([
    unwrap(serverApi.GET("/v1/gallery", { params: { query: { limit: LANDING_WORKS } } })),
    unwrap(serverApi.GET("/v1/creators", { params: { query: { sort: "RATING", limit: MASTER_CANDIDATES } } })),
    landingStats(),
    serverApi.GET("/v1/listings/popular", { params: { query: { cityId, limit: POPULAR_LISTINGS } } }),
  ])
  const creators = bestMasters(candidates.items, stats?.averageRating, LANDING_MASTERS)
  const covers = await coversOf(creators.map((creator) => creator.id))
  const city = cityId ? { id: cityId, name: query.cityName } : undefined
  return (
    <Landing
      works={works.items}
      creators={creators}
      covers={covers}
      stats={stats ? statItemsOf(stats) : []}
      popular={popular?.items}
      city={city}
    />
  )
}
