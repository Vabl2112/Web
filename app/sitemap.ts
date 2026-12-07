import type { MetadataRoute } from "next"
import { serverApi } from "@/lib/api/server"
import { siteOrigin } from "@/lib/site"

/** The sections of the site and the documents. */
const SECTIONS = ["/", "/creators", "/listings", "/gallery", "/terms", "/privacy"]
/** The largest page the API gives. */
const PAGE_SIZE = 60
/** At most 3 000 showcases and 3 000 listings, far more than the pilot has; one sitemap may hold 50 000 addresses. */
const MAX_PAGES = 50

interface IdPage {
  items: { id: string }[]
  nextCursor?: string | null
}

/** Every id of a public list, page after page; a failure ends the list where it is, so the sitemap still has what was read. */
async function idsOf(read: (cursor?: string) => Promise<IdPage | undefined>): Promise<string[]> {
  const ids: string[] = []
  let cursor: string | undefined
  for (let page = 0; page < MAX_PAGES; page++) {
    const answer = await read(cursor).catch(() => undefined)
    if (answer === undefined) break
    ids.push(...answer.items.map((item) => item.id))
    if (!answer.nextCursor) break
    cursor = answer.nextCursor
  }
  return ids
}

/** The public pages for search engines: the sections, every visible showcase and every public listing, read anew at each request. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = await siteOrigin()
  const [creators, listings] = await Promise.all([
    idsOf(async (cursor) => (await serverApi.GET("/v1/creators", { params: { query: { cursor, limit: PAGE_SIZE } } })).data),
    idsOf(async (cursor) => (await serverApi.GET("/v1/listings", { params: { query: { cursor, limit: PAGE_SIZE } } })).data),
  ])
  return [
    ...SECTIONS.map((path) => ({ url: `${origin}${path}` })),
    ...creators.map((id) => ({ url: `${origin}/creators/${id}` })),
    ...listings.map((id) => ({ url: `${origin}/listings/${id}` })),
  ]
}
