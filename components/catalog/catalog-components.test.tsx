import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import type { Category, CreatorProfile, CreatorSummary, ListingSummary } from "@/lib/catalog"
import { CreatorCard } from "./creator-card"
import { CreatorProfileHeader } from "./creator-profile-header"
import { CategoryChips, SearchForm, TypeTabs } from "./filters"
import { ListingCard } from "./listing-card"
import { MasonryGrid } from "./masonry-grid"

const plain = (text: string) => text.replace(/\s/g, " ")

const CERAMICS = { id: "0192f1c6-1111-7000-8000-000000000001", slug: "ceramics", name: "Керамика" }
const KAZAN = { id: "0192f1c6-2222-7000-8000-000000000002", name: "Казань" }
const IMAGE = { width: 1280, height: 960, variants: [{ width: 640, url: "https://media.example.org/m/640.webp" }] }

const creator: CreatorSummary = {
  id: "0192f1c6-2a7e-7d3a-9d6c-5b1f3a0c4e11",
  displayName: "Анна Керамика",
  category: CERAMICS,
  tags: [],
  verified: false,
  worksCount: 0,
  previews: [],
}

describe("CreatorCard", () => {
  it("shows the first works in a row that leads to the showcase and stays silent for a reader, and no row without works (ADR 0036)", () => {
    const previews = [1, 2, 3, 4].map((n) => ({
      id: `0192f1c6-3333-7000-8000-00000000000${n}`,
      image: { ...IMAGE, variants: [{ width: 640, url: `https://media.example.org/m/work-${n}.webp` }] },
    }))
    const html = renderToStaticMarkup(<CreatorCard creator={{ ...creator, previews, worksCount: 4 }} />)
    const row = html.slice(html.indexOf('data-testid="creator-previews"'))

    expect(row).toContain("work-1.webp")
    expect(row).toContain("work-3.webp")
    // Three large works rather than four small ones (ADR 0061).
    expect(row).not.toContain("work-4.webp")
    expect(html).toMatch(/<a[^>]*tabindex="-1"[^>]*aria-hidden="true"[^>]*data-testid="creator-previews"/)
    expect(renderToStaticMarkup(<CreatorCard creator={creator} />)).not.toContain("creator-previews")
  })

  it("links to the showcase and shows the name and the category", () => {
    const html = renderToStaticMarkup(<CreatorCard creator={creator} />)

    expect(html).toContain(`href="/creators/${creator.id}"`)
    expect(html).toContain("Анна Керамика")
    expect(html).toContain("Керамика")
    expect(html).toContain("Профиль")
  })

  it("leaves out what the API did not send: the city, the tags, the avatar", () => {
    const html = renderToStaticMarkup(<CreatorCard creator={creator} />)

    expect(html).not.toContain("Казань")
    expect(html).not.toContain("<ul")
    expect(html).not.toContain("<img")
  })

  it("says that the master works in the whole country and until when no orders are taken (ADR 0065)", () => {
    const html = renderToStaticMarkup(<CreatorCard creator={{ ...creator, nationwide: true, ordersPausedUntil: "2027-01-15" }} />)

    expect(html).toContain("Керамика · по всей стране")
    expect(html).toContain("Не принимает заказы до 15 января")
    expect(renderToStaticMarkup(<CreatorCard creator={{ ...creator, nationwide: false }} />)).not.toMatch(/по всей стране|Не принимает/)
  })

  it("adds the city, the tags and the avatar when there are some", () => {
    const html = renderToStaticMarkup(<CreatorCard creator={{ ...creator, city: KAZAN, tags: ["кружки", "ручная работа"], avatar: IMAGE }} />)

    expect(html).toContain("Казань")
    expect(html).toContain("кружки")
    expect(html).toContain("<img")
  })

  it("shows the mark, the stars, the experience and the works when the API sent them (AC-47, AC-48)", () => {
    const html = renderToStaticMarkup(
      <CreatorCard creator={{ ...creator, verified: true, rating: { average: 4.8, count: 12 }, experienceSinceYear: 2016, worksCount: 24 }} />,
    )

    expect(html).toContain("Проверен")
    expect(html).toContain("4,8")
    expect(html).toContain("(12 отзывов)")
    expect(html).toContain("Опыт")
    expect(html).toContain("24 работы")
  })

  it("shows none of them when the API sent none: no mark, no stars, no empty counts", () => {
    const html = renderToStaticMarkup(<CreatorCard creator={creator} />)

    expect(html).not.toContain("Проверен")
    expect(html).not.toContain("отзыв")
    expect(html).not.toContain("Опыт")
    expect(html).not.toContain("0 работ")
  })

  it("puts the given action beside the button to the showcase", () => {
    const html = renderToStaticMarkup(<CreatorCard creator={creator} action={<button>Написать</button>} />)

    expect(html).toContain("Написать")
  })
})

const listing: ListingSummary = {
  id: "0192f1c6-3333-7000-8000-000000000003",
  creator: { id: creator.id, displayName: "Анна Керамика" },
  creatorVerified: false,
  type: "READY_PRODUCT",
  title: "Кружка ручной работы",
  category: CERAMICS,
  currency: "RUB",
  deliveryAvailable: false,
}

describe("ListingCard", () => {
  it("says 'by agreement' when there is no price, and names the type and the maker", () => {
    const html = renderToStaticMarkup(<ListingCard listing={listing} />)

    expect(html).toContain("По договорённости")
    expect(html).toContain("Готовый товар")
    expect(html).toContain("Кружка ручной работы")
    expect(html).toContain("Анна Керамика")
    expect(html).toContain(`href="/listings/${listing.id}"`)
  })

  it("links the maker to the showcase, and leaves the maker out on the showcase of that maker", () => {
    const withMaker = renderToStaticMarkup(<ListingCard listing={listing} />)
    const without = renderToStaticMarkup(<ListingCard listing={listing} showMaker={false} />)

    expect(withMaker).toContain(`href="/creators/${creator.id}"`)
    expect(without).not.toContain(`href="/creators/${creator.id}"`)
    expect(without).not.toContain("Анна Керамика")
  })

  it("puts the given action at the bottom of the card", () => {
    const html = renderToStaticMarkup(<ListingCard listing={listing} action={<button>Написать</button>} />)

    expect(html).toContain("Написать")
  })

  it("shows the price, the city and the delivery: a ready product at its price, a service from its price (ADR 0037)", () => {
    const html = plain(renderToStaticMarkup(<ListingCard listing={{ ...listing, priceFromMinor: 250000, city: KAZAN, deliveryAvailable: true }} />))
    const service = plain(renderToStaticMarkup(<ListingCard listing={{ ...listing, type: "SERVICE", priceFromMinor: 250000 }} />))

    expect(html).toContain("2 500 ₽")
    expect(html).not.toContain("от 2 500 ₽")
    expect(html).toContain("Казань · доставка")
    expect(service).toContain("от 2 500 ₽")
  })

  it("is the product card of the first web for every type: the square photo with the type on it, the category, the maker", () => {
    const action = <button>Написать</button>
    const product = renderToStaticMarkup(<ListingCard listing={{ ...listing, photo: IMAGE }} action={action} />)
    const service = renderToStaticMarkup(<ListingCard listing={{ ...listing, type: "SERVICE", photo: IMAGE }} action={action} />)

    for (const [html, type] of [
      [product, "Готовый товар"],
      [service, "Услуга"],
    ] as const) {
      expect(html).toContain("<img")
      expect(html).toContain("aspect-square")
      expect(html).toContain(type)
      expect(html).toContain("Керамика")
      expect(html).toContain("Анна Керамика")
      expect(html).toContain("Написать")
    }
  })

  it("shows the rating and the mark of the maker, the subcategory and a ready product out of stock; nothing of it when there is none", () => {
    const full = plain(
      renderToStaticMarkup(
        <ListingCard
          listing={{
            ...listing,
            creatorRating: { average: 4.8, count: 12 },
            creatorVerified: true,
            subcategory: { id: "0192f1c6-1111-7000-8000-000000000009", slug: "mugs", name: "Посуда" },
            inStock: false,
          }}
        />,
      ),
    )
    const bare = plain(renderToStaticMarkup(<ListingCard listing={{ ...listing, inStock: true }} />))

    expect(full).toContain("4,8")
    expect(full).toContain("12 отзывов")
    expect(full).toContain("Проверен")
    expect(full).toContain("Керамика · Посуда")
    expect(full).toContain("Нет в наличии")
    expect(bare).not.toContain("Проверен")
    expect(bare).not.toContain("отзыв")
    expect(bare).not.toContain("Нет в наличии")
  })

  it("shows the sign of the type where a listing has no photo, and the row of the list view with the photo on the left", () => {
    const noPhoto = renderToStaticMarkup(<ListingCard listing={listing} />)
    const row = renderToStaticMarkup(<ListingCard listing={{ ...listing, photo: IMAGE }} view="list" />)

    expect(noPhoto).not.toContain("<img")
    expect(noPhoto).toContain("lucide-package")
    expect(row).toContain("<img")
    expect(row).toContain("w-28")
    expect(row).toContain("Кружка ручной работы")
  })
})

const profile: CreatorProfile = { ...creator, publishedAt: "2026-10-25T09:30:00Z", subscribersCount: 0 }

const RATED: CreatorProfile = { ...profile, verified: true, rating: { average: 5, count: 1 }, worksCount: 3, experienceSinceYear: 2020 }

describe("CreatorProfileHeader", () => {
  it("has no empty sections for a showcase without a bio, a city and tags (AC-05)", () => {
    const html = renderToStaticMarkup(<CreatorProfileHeader creator={profile} />)

    expect(html).toContain("<h1")
    expect(html).toContain("Анна Керамика")
    expect(html).not.toContain("<ul")
    expect(html).not.toContain("leading-relaxed")
    expect(html).not.toContain("Казань")
  })

  it("shows the bio, the city and the tags when there are some", () => {
    const html = renderToStaticMarkup(<CreatorProfileHeader creator={{ ...profile, bio: "Посуда на гончарном круге.", city: KAZAN, tags: ["кружки"] }} />)

    expect(html).toContain("Посуда на гончарном круге.")
    expect(html).toContain("Казань")
    expect(html).toContain("кружки")
  })

  it("says that the master works in the whole country and until when no orders are taken (ADR 0065)", () => {
    const html = renderToStaticMarkup(<CreatorProfileHeader creator={{ ...profile, nationwide: true, ordersPausedUntil: "2027-01-15" }} />)

    expect(html).toContain("Работает по всей стране")
    expect(html).toContain("Не принимает заказы до 15 января")
  })

  it("shows the stars, the mark, the experience and the works from the API (AC-47, AC-48)", () => {
    const html = renderToStaticMarkup(<CreatorProfileHeader creator={RATED} />)

    expect(html).toContain("Проверен")
    expect(html).toContain("5,0")
    expect(html).toContain("(1 отзыв)")
    expect(html).toContain("Опыт")
    expect(html).toContain("3 работы")
  })

  it("shows no line of feedback, no mark and no counts when the API sent none (ADR 0038)", () => {
    const html = renderToStaticMarkup(<CreatorProfileHeader creator={profile} />)

    expect(html).not.toContain("отзыв")
    expect(html).not.toContain("Проверен")
    expect(html).not.toContain("Опыт")
  })
})

describe("MasonryGrid", () => {
  it("makes a link of a tile that has a destination and leaves the others as pictures", () => {
    const html = renderToStaticMarkup(
      <MasonryGrid
        tiles={[
          { id: "a", image: IMAGE, title: "Ваза", href: "/creators/42" },
          { id: "b", image: IMAGE },
        ]}
      />,
    )

    expect(html.match(/<a /g)).toHaveLength(1)
    expect(html).toContain('href="/creators/42"')
    expect(html.match(/<img /g)).toHaveLength(2)
    expect(html).toContain('alt="Ваза"')
  })

  it("with onOpen keeps a tile with a destination a link and makes the others buttons that open the work (ADR 0035)", () => {
    const html = renderToStaticMarkup(
      <MasonryGrid
        tiles={[
          { id: "a", image: IMAGE, title: "Ваза", href: "/creators/42" },
          { id: "b", image: IMAGE, title: "Кувшин" },
          { id: "c", image: IMAGE },
        ]}
        onOpen={() => undefined}
      />,
    )

    expect(html.match(/<a /g)).toHaveLength(1)
    expect(html).toContain('href="/creators/42"')
    expect(html.match(/<button /g)).toHaveLength(2)
    expect(html).toContain('aria-label="Открыть работу «Кувшин»"')
    expect(html).toContain('aria-label="Открыть работу"')
  })
})

const categories: Category[] = [{ ...CERAMICS, children: [{ id: "0192f1c6-1111-7000-8000-000000000011", slug: "tableware", name: "Посуда" }], features: [] }]

describe("CategoryChips", () => {
  it("links every category by its slug and marks the chosen one", () => {
    const html = renderToStaticMarkup(<CategoryChips categories={categories} basePath="/gallery" query={{ category: CERAMICS }} />)

    expect(html).toContain(`href="/gallery/category/ceramics"`)
    expect(html).toContain('href="/gallery"')
    expect(html.match(/aria-current="true"/g)).toHaveLength(1)
  })

  it("offers the subcategories of the chosen category only when asked to", () => {
    const query = { category: CERAMICS }

    expect(renderToStaticMarkup(<CategoryChips categories={categories} basePath="/gallery" query={query} />)).not.toContain("Посуда")
    expect(renderToStaticMarkup(<CategoryChips categories={categories} basePath="/gallery" query={query} withSubcategories />)).toContain("Посуда")
    expect(renderToStaticMarkup(<CategoryChips categories={categories} basePath="/gallery" query={{}} withSubcategories />)).not.toContain("Посуда")
  })
})

describe("a category of the address that is not offered any more", () => {
  const hidden = "0192f1c6-1111-7000-8000-0000000000ff"

  it("is the chosen one instead of 'all'", () => {
    const html = renderToStaticMarkup(<CategoryChips categories={categories} basePath="/gallery" query={{ category: { id: hidden } }} withSubcategories />)

    expect(html.match(/aria-current="true"[^>]*>[^<]*/g)).toEqual([expect.stringContaining("Категория из ссылки")])
  })

  it("is nowhere while another one, or none, is chosen", () => {
    expect(renderToStaticMarkup(<CategoryChips categories={categories} basePath="/gallery" query={{}} />)).not.toContain("Категория из ссылки")
    expect(renderToStaticMarkup(<CategoryChips categories={categories} basePath="/gallery" query={{ category: CERAMICS }} />)).not.toContain(
      "Категория из ссылки",
    )
  })
})

describe("TypeTabs", () => {
  it("has a tab for every type of listing and keeps the other filters in the links", () => {
    const html = renderToStaticMarkup(<TypeTabs basePath="/listings" query={{ q: "чашка", type: "SERVICE" }} />)

    expect(html).toContain("Услуга")
    expect(html).toContain("Готовый товар")
    expect(html).toContain("На заказ")
    expect(html).toContain("type=READY_PRODUCT")
    expect(html).toContain("q=")
  })
})

describe("SearchForm", () => {
  it("is a plain GET form that keeps the other filters in hidden fields", () => {
    const html = renderToStaticMarkup(<SearchForm section="/listings" query={{ category: CERAMICS, type: "SERVICE", q: "кружка" }} placeholder="Поиск" />)

    // The category has a page of its own: the form goes there, and only the other filters are hidden fields.
    expect(html).toContain('action="/listings/category/ceramics"')
    expect(html).toContain('method="get"')
    expect(html).not.toContain('name="categoryId"')
    expect(html).toContain('name="type" value="SERVICE"')
    expect(html).toContain('name="q"')
    expect(html).toContain('value="кружка"')
    // No visible button, as in the prototype: Enter sends the form, and the button that is there is for a screen reader only.
    expect(html).toContain("sr-only")
  })
})
