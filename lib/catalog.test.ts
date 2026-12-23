import { describe, expect, it } from "vitest"
import {
  type Category,
  catalogHref,
  catalogPath,
  categoryOfPath,
  closestApiQuery,
  continuedHref,
  creatorSortOf,
  droppedText,
  facetsApiQuery,
  filterCount,
  linkedCategory,
  listingsApiQuery,
  parseCatalogQuery,
  toggleOption,
  withCity,
} from "./catalog"

const CATEGORY = "0192f1c6-1111-7000-8000-000000000001"
const SUBCATEGORY = "0192f1c6-1111-7000-8000-000000000011"
const CITY = "0192f1c6-2222-7000-8000-000000000002"
const TABLEWARE = { id: SUBCATEGORY, slug: "tableware", name: "Посуда" }
const CERAMICS: Category = { id: CATEGORY, slug: "ceramics", name: "Керамика", children: [TABLEWARE], features: [] }

describe("parseCatalogQuery", () => {
  it("reads the filters of the address", () => {
    expect(parseCatalogQuery({ categoryId: CATEGORY, subcategoryId: SUBCATEGORY, type: "SERVICE", q: "  кружка " })).toEqual({
      category: { id: CATEGORY },
      subcategory: { id: SUBCATEGORY },
      type: "SERVICE",
      q: "кружка",
    })
  })

  it("takes the category of the path before the one of the query", () => {
    expect(parseCatalogQuery({ categoryId: CITY, q: "кружка" }, { category: CERAMICS })).toEqual({ category: CERAMICS, q: "кружка" })
    expect(parseCatalogQuery({ subcategoryId: SUBCATEGORY }, { category: CERAMICS }).subcategory).toEqual({ id: SUBCATEGORY })
  })

  it("drops a value that is not valid, so the API never gets it", () => {
    expect(parseCatalogQuery({ categoryId: "not-an-id", type: "TATTOO", q: "   " })).toEqual({})
  })

  it("reads a city, and its name only together with a valid id", () => {
    expect(parseCatalogQuery({ cityId: CITY, cityName: " Казань " })).toEqual({ cityId: CITY, cityName: "Казань" })
    expect(parseCatalogQuery({ cityId: "nonsense", cityName: "Казань" })).toEqual({})
    expect(parseCatalogQuery({ cityName: "Казань" })).toEqual({})
  })

  it("reads the order of the masters: only RATING is one, the newest first needs no word", () => {
    expect(parseCatalogQuery({ sort: "RATING" })).toEqual({ sort: "RATING" })
    expect(parseCatalogQuery({ sort: "NEWEST" })).toEqual({})
    expect(parseCatalogQuery({ sort: "best" })).toEqual({})
  })

  it("keeps a subcategory only together with its category", () => {
    expect(parseCatalogQuery({ subcategoryId: SUBCATEGORY })).toEqual({})
  })

  it("takes the first of a repeated parameter and cuts a long search to the limit of the contract", () => {
    expect(parseCatalogQuery({ type: ["MADE_TO_ORDER", "SERVICE"] }).type).toBe("MADE_TO_ORDER")
    expect(parseCatalogQuery({ q: "я".repeat(300) }).q).toHaveLength(100)
  })

  it("reads the price, the stock, the mark and the orders of services and goods, and drops what is not valid", () => {
    expect(parseCatalogQuery({ priceMin: "1000", priceMax: "5000", inStock: "true", verified: "true", sort: "PRICE_DESC" })).toEqual({
      priceMin: 1000,
      priceMax: 5000,
      inStock: true,
      verified: true,
      sort: "PRICE_DESC",
    })
    expect(parseCatalogQuery({ priceMin: "-5", priceMax: "1,5", inStock: "1", sort: "CHEAPEST" })).toEqual({})
    // A range turned upside down keeps its lower bound only: the API would refuse it.
    expect(parseCatalogQuery({ priceMin: "5000", priceMax: "1000" })).toEqual({ priceMin: 5000 })
    expect(parseCatalogQuery({ priceMin: "99999999999" })).toEqual({})
  })

  it("gives the masters only the order they know", () => {
    expect(creatorSortOf(parseCatalogQuery({ sort: "RATING" }))).toBe("RATING")
    expect(creatorSortOf(parseCatalogQuery({ sort: "PRICE_ASC" }))).toBeUndefined()
  })

  it("puts the best matches of a search first unless the newest are asked (ADR 0039)", () => {
    expect(parseCatalogQuery({ q: "кружка", sort: "NEWEST" })).toEqual({ q: "кружка", sort: "NEWEST" })
    expect(creatorSortOf(parseCatalogQuery({ q: "анна" }))).toBe("RELEVANCE")
    expect(creatorSortOf(parseCatalogQuery({ q: "анна", sort: "PRICE_ASC" }))).toBe("RELEVANCE")
    expect(creatorSortOf(parseCatalogQuery({ q: "анна", sort: "NEWEST" }))).toBeUndefined()
    expect(creatorSortOf(parseCatalogQuery({ q: "анна", sort: "RATING" }))).toBe("RATING")
    expect(listingsApiQuery(parseCatalogQuery({ q: "кружка" })).sort).toBe("RELEVANCE")
    expect(listingsApiQuery(parseCatalogQuery({ q: "кружка", sort: "NEWEST" })).sort).toBeUndefined()
    expect(listingsApiQuery(parseCatalogQuery({ q: "кружка", sort: "PRICE_ASC" })).sort).toBe("PRICE_ASC")
    expect(listingsApiQuery({}).sort).toBeUndefined()
    // The counts of the filters and the closest listings take no order.
    expect(facetsApiQuery({ q: "кружка" })).not.toHaveProperty("sort", "RELEVANCE")
    expect(closestApiQuery({ q: "кружка" })).not.toHaveProperty("sort", "RELEVANCE")
  })
})

describe("listingsApiQuery", () => {
  it("asks the API in kopecks and with the type as a list", () => {
    expect(listingsApiQuery({ type: "SERVICE", priceMin: 1000, priceMax: 2500, inStock: true, sort: "RATING" })).toMatchObject({
      type: ["SERVICE"],
      priceMin: 100000,
      priceMax: 250000,
      inStock: true,
      sort: "RATING",
    })
  })
})

describe("catalogHref", () => {
  it("is the plain path without filters", () => {
    expect(catalogHref("/creators", {})).toBe("/creators")
    expect(catalogHref("/creators", { q: "", category: undefined })).toBe("/creators")
  })

  it("puts the filters in a fixed order, escaped", () => {
    expect(catalogHref("/listings", { q: "чашка ручной работы", type: "READY_PRODUCT", category: { id: CATEGORY } })).toBe(
      `/listings?categoryId=${CATEGORY}&type=READY_PRODUCT&q=%D1%87%D0%B0%D1%88%D0%BA%D0%B0+%D1%80%D1%83%D1%87%D0%BD%D0%BE%D0%B9+%D1%80%D0%B0%D0%B1%D0%BE%D1%82%D1%8B`,
    )
  })

  it("keeps the city in the address with its name", () => {
    expect(catalogHref("/creators", { cityId: CITY, cityName: "Казань" })).toBe(
      `/creators?cityId=${CITY}&cityName=%D0%9A%D0%B0%D0%B7%D0%B0%D0%BD%D1%8C`,
    )
  })

  it("makes the address of a link that removes a filter", () => {
    expect(catalogHref("/gallery", { category: CERAMICS, subcategory: undefined })).toBe("/gallery/category/ceramics")
  })

  it("has the category in the path by its slug, and the other filters in the query (ADR 0051)", () => {
    expect(catalogHref("/listings", { category: CERAMICS, subcategory: TABLEWARE, type: "SERVICE" })).toBe("/listings/category/ceramics/tableware?type=SERVICE")
    // Masters are listed by a category only.
    expect(catalogHref("/creators", { category: CERAMICS, subcategory: TABLEWARE, sort: "RATING" })).toBe("/creators/category/ceramics?sort=RATING")
    expect(catalogPath("/creators", {})).toBe("/creators")
  })

  it("keeps the id of a category without a page: a hidden one, and one of a list that is not a section", () => {
    expect(catalogHref("/listings", { category: { id: CATEGORY }, subcategory: TABLEWARE })).toBe(`/listings?categoryId=${CATEGORY}&subcategoryId=${SUBCATEGORY}`)
    expect(catalogHref("/listings", { category: CERAMICS, subcategory: { id: SUBCATEGORY } })).toBe(`/listings/category/ceramics?subcategoryId=${SUBCATEGORY}`)
    expect(catalogHref("/cabinet/tenders", { category: CERAMICS })).toBe(`/cabinet/tenders?categoryId=${CATEGORY}`)
  })
})

describe("the category of an address", () => {
  it("is found by its slugs; a slug nobody has and one step too many lead nowhere", () => {
    expect(categoryOfPath([CERAMICS], ["ceramics"])).toEqual({ category: { id: CATEGORY, slug: "ceramics" } })
    expect(categoryOfPath([CERAMICS], ["ceramics", "tableware"])).toEqual({
      category: { id: CATEGORY, slug: "ceramics" },
      subcategory: { id: SUBCATEGORY, slug: "tableware" },
    })
    expect(categoryOfPath([CERAMICS], ["wood"])).toBeNull()
    expect(categoryOfPath([CERAMICS], ["ceramics", "wood"])).toBeNull()
    expect(categoryOfPath([CERAMICS], ["ceramics", "tableware", "mugs"])).toBeNull()
  })

  it("gets its slug from the categories that are offered, and loses it when it is hidden", () => {
    expect(linkedCategory([CERAMICS], { category: { id: CATEGORY }, subcategory: { id: SUBCATEGORY } })).toEqual({
      category: { id: CATEGORY, slug: "ceramics" },
      subcategory: { id: SUBCATEGORY, slug: "tableware" },
    })
    expect(linkedCategory([], { category: CERAMICS })).toEqual({ category: { id: CATEGORY } })
    expect(linkedCategory([CERAMICS], {})).toEqual({})
  })
})

describe("continuedHref", () => {
  it("is the address of the rest of the list with the same filters, and nothing at its end", () => {
    expect(continuedHref("/listings", { category: CERAMICS, q: "ваза" }, "abc")).toBe("/listings/category/ceramics?q=%D0%B2%D0%B0%D0%B7%D0%B0&cursor=abc")
    expect(continuedHref("/listings", {}, null)).toBeUndefined()
  })
})

describe("withCity", () => {
  it("changes the city and keeps the rest of the address, every option of a feature too, from the start of the list", () => {
    expect(withCity("/listings/category/ceramics", "option=a&option=b&cursor=x&cityId=old&cityName=old", { id: CITY, name: "Omsk" })).toBe(
      `/listings/category/ceramics?option=a&option=b&cityId=${CITY}&cityName=Omsk`,
    )
    expect(withCity("/creators", `cityId=${CITY}&cityName=Omsk`, null)).toBe("/creators")
  })
})

describe("filterCount", () => {
  it("counts the filters of the panel, not the search or the name of the city", () => {
    expect(filterCount({})).toBe(0)
    expect(filterCount({ q: "кружка" })).toBe(0)
    expect(filterCount({ category: CERAMICS, subcategory: TABLEWARE })).toBe(2)
    expect(filterCount({ type: "SERVICE", cityId: CITY, cityName: "Казань", sort: "RATING", q: "x" })).toBe(3)
  })
})

describe("the options of features in the address (ADR 0023)", () => {
  const A = "0192f1c6-5555-7000-8000-00000000000a"
  const B = "0192f1c6-5555-7000-8000-00000000000b"

  it("reads them sorted and once each, only with a category, and drops what is not an id", () => {
    expect(parseCatalogQuery({ categoryId: CATEGORY, option: [B, A, B, "x"] }).options).toEqual([A, B])
    expect(parseCatalogQuery({ categoryId: CATEGORY, option: A }).options).toEqual([A])
    expect(parseCatalogQuery({ option: A }).options).toBeUndefined()
  })

  it("writes each option as its own parameter, toggles one, and asks the API with them", () => {
    expect(catalogHref("/listings", { category: CERAMICS, options: [A, B], view: "list" })).toBe(
      `/listings/category/ceramics?option=${A}&option=${B}&view=list`,
    )
    expect(toggleOption({ options: [A] }, B).options).toEqual([A, B])
    expect(toggleOption({ options: [A] }, A).options).toBeUndefined()
    expect(listingsApiQuery({ options: [A] }).option).toEqual([A])
    expect(facetsApiQuery({ options: [A], sort: "PRICE_ASC" })).not.toHaveProperty("sort", "PRICE_ASC")
  })
})

describe("the closest listings (ADR 0032)", () => {
  it("are asked with the filters of the list but without the order", () => {
    const query = { category: CERAMICS, cityId: CITY, q: "кружка", priceMax: 500, sort: "PRICE_ASC" as const }

    expect(closestApiQuery(query)).toEqual({ ...listingsApiQuery(query), sort: undefined })
  })

  it("name the dropped filters as words after «без учёта» (AC-62)", () => {
    expect(droppedText([])).toBe("")
    expect(droppedText(["PRICE"])).toBe("цены")
    expect(droppedText(["PRICE", "CITY"])).toBe("цены и города")
    expect(droppedText(["OPTIONS", "PRICE", "IN_STOCK", "VERIFIED", "CITY", "SUBCATEGORY", "QUERY"])).toBe(
      "характеристик, цены, наличия, проверки мастера, города, подкатегории и запроса",
    )
  })
})
