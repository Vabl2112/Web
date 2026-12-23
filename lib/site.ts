import { headers } from "next/headers"

/**
 * The address of the site as the visitor reached it, for the absolute links of `robots.txt` and of the sitemap. nginx in front of Next
 * passes the host and the scheme on (D8); without them the address of a local run is assumed.
 */
export async function siteOrigin(): Promise<string> {
  const known = await headers()
  const host = known.get("x-forwarded-host") ?? known.get("host") ?? "localhost:3000"
  const scheme = known.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https")
  return `${scheme}://${host}`
}

/** The pages of a person that no search engine needs: the cabinet, the administration, the feed, the messages and the one-time links. */
export const PRIVATE_PATHS = ["/cabinet", "/admin", "/feed", "/messages", "/verify-email", "/reset-password", "/unsubscribe", "/account-deleted"]

/**
 * What every preview of a link to the site says (`og:site_name`, `og:locale`); a page that sets its own preview spreads it in. The picture
 * is the one of the site, for the pages without a picture of their own. */
export const OPEN_GRAPH: { siteName: string; locale: string; images: string[] } = { siteName: "EGG", locale: "ru_RU", images: ["/og.png"] }
