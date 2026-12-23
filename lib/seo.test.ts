import { describe, expect, it, vi } from "vitest"
import type { Category } from "@/lib/catalog"
import { isIndexable, pageMetadata, sectionCrumbs, sectionMetadata, sectionTexts, snippetOf } from "./seo"

vi.mock("next/headers", () => ({ headers: async () => new Map() }))

const TABLEWARE = { id: "0192f1c6-1111-7000-8000-000000000011", slug: "tableware", name: "Посуда" }
const CERAMICS: Category = { id: "0192f1c6-1111-7000-8000-000000000001", slug: "ceramics", name: "Керамика и стекло", children: [TABLEWARE], features: [] }
const page = (query = {}, more = {}) => ({ categories: [CERAMICS], query, empty: false, ...more })

describe("snippetOf", () => {
  it("is one line, cut between words", () => {
    expect(snippetOf("  Кружки\n\nи  вазы ")).toBe("Кружки и вазы")
    const long = snippetOf("слово ".repeat(60))
    expect(long.length).toBeLessThanOrEqual(160)
    expect(long).toMatch(/слово…$/)
    expect(snippetOf(undefined)).toBe("")
  })
})

describe("what a search shows (ADR 0051)", () => {
  it("is a section, a category and a subcategory as a whole, in any order and look", () => {
    expect(isIndexable(page())).toBe(true)
    expect(isIndexable(page({ category: CERAMICS, subcategory: TABLEWARE }))).toBe(true)
    expect(isIndexable(page({ category: CERAMICS, sort: "RATING", view: "list" }))).toBe(true)
  })

  it("is not a part of a list, its continuation, an empty category or a hidden one", () => {
    expect(isIndexable(page({ q: "ваза" }))).toBe(false)
    expect(isIndexable(page({ cityId: "1", cityName: "Омск" }))).toBe(false)
    expect(isIndexable(page({ category: CERAMICS, options: ["1"] }))).toBe(false)
    expect(isIndexable(page({}, { cursor: "abc" }))).toBe(false)
    expect(isIndexable(page({ category: CERAMICS }, { empty: true }))).toBe(false)
    expect(isIndexable(page({ category: { id: CERAMICS.id } }))).toBe(false)
    // An empty section is still the section.
    expect(isIndexable(page({}, { empty: true }))).toBe(true)
  })

  it("has one address for every variant of a page, and none for a page that is not shown", () => {
    const sorted = sectionMetadata("/listings", page({ category: CERAMICS, sort: "PRICE_ASC" }))
    const searched = sectionMetadata("/listings", page({ category: CERAMICS, q: "ваза" }))

    expect(sorted.alternates).toEqual({ canonical: "/listings/category/ceramics" })
    expect(sorted.robots).toBeUndefined()
    expect(searched.alternates).toBeUndefined()
    expect(searched.robots).toEqual({ index: false, follow: true })
  })
})

describe("the words of a page of a section", () => {
  it("are different for every section and category", () => {
    const pages = (["/creators", "/listings", "/gallery"] as const).flatMap((section) =>
      [{}, { category: CERAMICS }, { category: CERAMICS, subcategory: TABLEWARE }].map((query) => sectionTexts(section, [CERAMICS], query)),
    )

    for (const key of ["title", "heading", "description"] as const) expect(new Set(pages.map((texts) => texts[key])).size).toBe(pages.length)
    expect(sectionTexts("/creators", [CERAMICS], { category: CERAMICS }).heading).toBe("Керамика и стекло: мастера")
    expect(sectionTexts("/gallery", [CERAMICS], { category: CERAMICS, subcategory: TABLEWARE }).heading).toBe("Керамика и стекло, посуда: фото работ")
  })

  it("lead back from a category, step by step", () => {
    expect(sectionCrumbs("/listings", [CERAMICS], {})).toEqual([])
    expect(sectionCrumbs("/listings", [CERAMICS], { category: CERAMICS, subcategory: TABLEWARE })).toEqual([
      { name: "Услуги и товары", href: "/listings" },
      { name: "Керамика и стекло", href: "/listings/category/ceramics" },
      { name: "Посуда" },
    ])
  })
})

describe("pageMetadata", () => {
  it("has the picture of the page in the preview, or the one of the site", () => {
    const base = { title: "Ваза", description: "Ваза", path: "/listings/1" }

    expect(pageMetadata({ ...base, image: "https://media/vase.webp" }).openGraph).toMatchObject({ images: ["https://media/vase.webp"], url: "/listings/1" })
    expect(pageMetadata(base).openGraph).toMatchObject({ images: ["/og.png"] })
    expect(pageMetadata(base).title).toBe("Ваза — EGG")
  })
})
