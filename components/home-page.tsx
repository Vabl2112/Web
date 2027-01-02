import { cookies } from "next/headers"
import { permanentRedirect, redirect } from "next/navigation"
import { Landing } from "@/components/home/landing"
import { SignedInHome } from "@/components/home/signed-in-home"
import { JsonLd } from "@/components/json-ld"
import { serverApi } from "@/lib/api/server"
import { masterHomeOf } from "@/lib/cabinet"
import { catalogHref, parseCatalogQuery } from "@/lib/catalog"
import { shownFrontPage } from "@/lib/front-page"
import { siteLd } from "@/lib/json-ld"
import { readLanding } from "@/lib/landing-data"
import { MY_PROFILE } from "@/lib/reads"
import type { SearchParams } from "@/lib/search-params"
import { siteOrigin } from "@/lib/site"
import { readOf, readStart } from "@/lib/start"
import { SESSION_MARKER_COOKIE } from "@/proxy"

/**
 * The front page, as in the first web. A guest gets the landing; a person who has signed in (the marker cookie of a session, read as the
 * router reads it) gets what is read for them (ADR 0086): a master goes on to his or her own page, everybody else has the feed here. The
 * board of works with a category used to live here, so such an address goes on to `/gallery`.
 */
export async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const query = parseCatalogQuery(await searchParams)
  if (query.category !== undefined) permanentRedirect(catalogHref("/gallery", { category: query.category, subcategory: query.subcategory }))
  if ((await cookies()).get(SESSION_MARKER_COOKIE)?.value) {
    const profile = readOf((await readStart()).personal, MY_PROFILE)
    if (profile) redirect(masterHomeOf(profile))
    return <SignedInHome />
  }
  const cityId = query.cityId
  // The changes of the administrator (ADR 0046) come with the rest; without them the page has its own texts.
  const [landing, { data: page }] = await Promise.all([readLanding(serverApi, cityId), serverApi.GET("/v1/front-page")])
  const city = cityId ? { id: cityId, name: query.cityName } : undefined
  return (
    <>
      <JsonLd data={siteLd(await siteOrigin())} />
      <Landing {...landing} city={city} page={shownFrontPage(page)} />
    </>
  )
}
