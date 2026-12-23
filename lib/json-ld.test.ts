import { describe, expect, it } from "vitest"
import type { CreatorProfile, Listing } from "@/lib/catalog"
import { breadcrumbLd, creatorLd, listingLd, scriptText, siteLd } from "./json-ld"

const ORIGIN = "https://egg.example.org"
const CATEGORY = { id: "c", slug: "ceramics", name: "Керамика" }

const listing: Listing = {
  id: "l1",
  creator: { id: "m1", displayName: "Анна" },
  type: "READY_PRODUCT",
  title: "Кружка",
  description: "Белая кружка",
  category: CATEGORY,
  currency: "RUB",
  priceFromMinor: 150050,
  inStock: true,
  deliveryAvailable: false,
  attributes: {},
  photos: [],
  features: [],
}

const creator: CreatorProfile = {
  id: "m1",
  displayName: "Анна",
  category: CATEGORY,
  tags: ["кружки"],
  publishedAt: "2026-10-25T09:30:00Z",
  verified: false,
  worksCount: 0,
  subscribersCount: 0,
}

describe("scriptText", () => {
  it("never lets a text of a person end the script", () => {
    const text = scriptText({ name: "</script><img src=x onerror=alert(1)>" })

    expect(text).not.toContain("<")
    expect(JSON.parse(text)).toEqual({ name: "</script><img src=x onerror=alert(1)>" })
  })
})

describe("listingLd", () => {
  it("sells a ready product at its price and says whether it is in stock", () => {
    expect(listingLd(ORIGIN, listing)).toMatchObject({
      "@type": "Product",
      name: "Кружка",
      offers: { "@type": "Offer", price: "1500.50", priceCurrency: "RUB", availability: "https://schema.org/InStock", url: `${ORIGIN}/listings/l1` },
    })
    expect(listingLd(ORIGIN, { ...listing, inStock: false })).toMatchObject({ offers: { availability: "https://schema.org/OutOfStock" } })
  })

  it("starts the price of a service and of a work made to order from its price", () => {
    const service = listingLd(ORIGIN, { ...listing, type: "SERVICE", inStock: undefined })
    const order = listingLd(ORIGIN, { ...listing, type: "MADE_TO_ORDER", inStock: undefined })

    expect(service).toMatchObject({ "@type": "Service", provider: { name: "Анна" }, offers: { "@type": "AggregateOffer", lowPrice: "1500.50" } })
    expect(service.offers).not.toHaveProperty("price")
    expect(order).toMatchObject({ "@type": "Product", offers: { lowPrice: "1500.50", availability: "https://schema.org/MadeToOrder" } })
  })

  it("has no offer when the price is by agreement", () => {
    expect(listingLd(ORIGIN, { ...listing, priceFromMinor: undefined })).not.toHaveProperty("offers")
  })
})

describe("creatorLd", () => {
  it("has the rating only when somebody has left one", () => {
    const rated = creatorLd(ORIGIN, { ...creator, rating: { average: 4.8, count: 12 } })

    expect(rated).toMatchObject({ "@type": "ProfilePage", mainEntity: { name: "Анна", aggregateRating: { ratingValue: 4.8, ratingCount: 12 } } })
    expect(creatorLd(ORIGIN, creator).mainEntity).not.toHaveProperty("aggregateRating")
  })
})

describe("breadcrumbLd and siteLd", () => {
  it("number the steps with absolute addresses, the page itself without one", () => {
    expect(breadcrumbLd(ORIGIN, [{ name: "Мастера", href: "/creators" }, { name: "Анна" }]).itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Мастера", item: `${ORIGIN}/creators` },
      { "@type": "ListItem", position: 2, name: "Анна" },
    ])
    expect(JSON.stringify(siteLd(ORIGIN))).toContain('"@type":"WebSite"')
    expect(JSON.stringify(siteLd(ORIGIN))).toContain(`"logo":"${ORIGIN}/icon-192x192.png"`)
  })
})
