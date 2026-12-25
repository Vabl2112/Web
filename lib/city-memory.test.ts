import { describe, expect, it } from "vitest"
import { inCity, isCityList, parseCity } from "./city-memory"

const KAZAN = { id: "0192f1c6-2222-7000-8000-000000000002", name: "Казань" }
const QUERY = `cityId=${KAZAN.id}&cityName=${encodeURIComponent(KAZAN.name)}`

describe("inCity", () => {
  it("adds the chosen city to the lists and to their categories", () => {
    expect(inCity("/creators", KAZAN)).toBe(`/creators?${QUERY}`)
    expect(inCity("/listings/category/ceramics/tableware", KAZAN)).toBe(`/listings/category/ceramics/tableware?${QUERY}`)
    expect(inCity("/search?q=ваза", KAZAN)).toBe(`/search?${new URLSearchParams({ q: "ваза" }).toString()}&${QUERY}`)
  })

  it("leaves every other page, a list with a city of its own and a person without a city alone", () => {
    for (const href of ["/", "/gallery", "/feed", `/creators/${KAZAN.id}`, "/creators?cityId=other", "/login"]) expect(inCity(href, KAZAN)).toBe(href)
    expect(inCity("/creators", null)).toBe("/creators")
  })
})

describe("isCityList", () => {
  it("knows the lists from the pages of one master or one listing", () => {
    expect(["/creators", "/listings", "/search", "/creators/category/ceramics"].every(isCityList)).toBe(true)
    expect([`/creators/${KAZAN.id}`, "/gallery", "/", "/feed", "/listingsx"].some(isCityList)).toBe(false)
  })
})

describe("parseCity", () => {
  it("reads what was stored and nothing else", () => {
    expect(parseCity(JSON.stringify(KAZAN))).toEqual(KAZAN)
    for (const raw of [null, "", "{", "null", "[]", JSON.stringify({ id: "1", name: "Казань" }), JSON.stringify({ id: KAZAN.id })]) expect(parseCity(raw)).toBeNull()
  })
})
