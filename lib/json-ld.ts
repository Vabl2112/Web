import type { CreatorProfile, Listing } from "@/lib/catalog"
import { largestSrcOf } from "@/lib/image-srcset"
import type { Crumb } from "@/lib/seo"

/** The words of schema.org about a page, for the search engines (ADR 0051). Every address in them is absolute. */
export type JsonLd = Record<string, unknown>

const CONTEXT = "https://schema.org"

/**
 * The text of a `<script>` with [data]. The names and texts in it are written by people, so `<` never appears as itself: otherwise
 * `</script>` in a description would end the script and the rest of the text would become markup.
 */
export function scriptText(data: JsonLd): string {
  return JSON.stringify(data).replaceAll("<", "\\u003c")
}

/** The way to a page: the last step is the page itself and has no address of its own. */
export function breadcrumbLd(origin: string, crumbs: Crumb[]): JsonLd {
  return {
    "@context": CONTEXT,
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, at) => ({
      "@type": "ListItem",
      position: at + 1,
      name: crumb.name,
      ...(crumb.href ? { item: `${origin}${crumb.href}` } : {}),
    })),
  }
}

/** The site and who stands behind it, on the front page. */
export function siteLd(origin: string): JsonLd {
  const organization = { "@type": "Organization", "@id": `${origin}/#organization`, name: "EGG", url: `${origin}/`, logo: `${origin}/icon-192x192.png` }
  return {
    "@context": CONTEXT,
    "@graph": [organization, { "@type": "WebSite", "@id": `${origin}/#website`, name: "EGG", url: `${origin}/`, inLanguage: "ru", publisher: { "@id": organization["@id"] } }],
  }
}

/** Minor units as schema.org wants a price: `150000` is `1500.00`. */
const amountOf = (minor: number) => (minor / 100).toFixed(2)

function availabilityOf(listing: Listing): string | undefined {
  if (listing.type === "MADE_TO_ORDER") return `${CONTEXT}/MadeToOrder`
  if (listing.type !== "READY_PRODUCT" || listing.inStock === undefined) return undefined
  return `${CONTEXT}/${listing.inStock ? "InStock" : "OutOfStock"}`
}

/**
 * The offer of a listing. A ready product is sold at its price; the price of a service or of a work made to order is where it starts
 * (ADR 0037), so it is the lowest one and not the price. A price "by agreement" is no offer.
 */
function offerOf(origin: string, listing: Listing): JsonLd | undefined {
  if (listing.priceFromMinor === undefined || listing.priceFromMinor === null) return undefined
  const price = amountOf(listing.priceFromMinor)
  const availability = availabilityOf(listing)
  return {
    ...(listing.type === "READY_PRODUCT" ? { "@type": "Offer", price } : { "@type": "AggregateOffer", lowPrice: price }),
    url: `${origin}/listings/${listing.id}`,
    priceCurrency: listing.currency,
    ...(availability ? { availability } : {}),
    seller: { "@type": "Organization", name: listing.creator.displayName, url: `${origin}/creators/${listing.creator.id}` },
  }
}

/** A listing: a service, or a product with its price and whether it is in stock. */
export function listingLd(origin: string, listing: Listing): JsonLd {
  const offers = offerOf(origin, listing)
  const maker = { "@type": "Organization", name: listing.creator.displayName, url: `${origin}/creators/${listing.creator.id}` }
  const common = {
    "@context": CONTEXT,
    name: listing.title,
    url: `${origin}/listings/${listing.id}`,
    category: listing.category.name,
    ...(listing.description ? { description: listing.description } : {}),
    ...(listing.photos.length > 0 ? { image: listing.photos.map((photo) => absolute(origin, largestSrcOf(photo))) } : {}),
    ...(offers ? { offers } : {}),
  }
  return listing.type === "SERVICE"
    ? { ...common, "@type": "Service", serviceType: listing.category.name, provider: maker, ...(listing.city ? { areaServed: listing.city.name } : {}) }
    : { ...common, "@type": "Product", sku: listing.id, brand: { "@type": "Brand", name: listing.creator.displayName } }
}

/** A showcase: the page of a master with the rating the visitors left. */
export function creatorLd(origin: string, creator: CreatorProfile): JsonLd {
  const url = `${origin}/creators/${creator.id}`
  return {
    "@context": CONTEXT,
    "@type": "ProfilePage",
    url,
    dateCreated: creator.publishedAt,
    mainEntity: {
      "@type": "Organization",
      name: creator.displayName,
      url,
      knowsAbout: [creator.category.name, ...creator.tags],
      ...(creator.bio ? { description: creator.bio } : {}),
      ...(creator.avatar ? { image: absolute(origin, largestSrcOf(creator.avatar)) } : {}),
      ...(creator.city ? { address: { "@type": "PostalAddress", addressLocality: creator.city.name } } : {}),
      ...(creator.rating
        ? { aggregateRating: { "@type": "AggregateRating", ratingValue: creator.rating.average, ratingCount: creator.rating.count, bestRating: 5, worstRating: 1 } }
        : {}),
    },
  }
}

const absolute = (origin: string, src: string) => new URL(src, origin).href
