import type { MetadataRoute } from "next"
import { PRIVATE_PATHS, siteOrigin } from "@/lib/site"

/** The public pages are open to search engines; the demo on Vercel (OD-24) holds only test data and is closed as a whole. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  if (process.env.VERCEL === "1") return { rules: { userAgent: "*", disallow: "/" } }
  return { rules: { userAgent: "*", allow: "/", disallow: PRIVATE_PATHS }, sitemap: `${await siteOrigin()}/sitemap.xml` }
}
