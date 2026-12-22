import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { Landing } from "@/components/home/landing"
import { SignedInHome } from "@/components/home/signed-in-home"
import { serverApi } from "@/lib/api/server"
import { catalogHref, parseCatalogQuery } from "@/lib/catalog"
import { shownFrontPage } from "@/lib/front-page"
import { readLanding } from "@/lib/landing-data"
import type { SearchParams } from "@/lib/search-params"
import { SESSION_MARKER_COOKIE } from "@/proxy"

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
  // The changes of the administrator (ADR 0046) come with the rest; without them the page has its own texts.
  const [landing, { data: page }] = await Promise.all([readLanding(serverApi, cityId), serverApi.GET("/v1/front-page")])
  const city = cityId ? { id: cityId, name: query.cityName } : undefined
  return <Landing {...landing} city={city} page={shownFrontPage(page)} />
}
