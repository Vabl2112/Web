import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { MOST_LISTS, firstPageOf, forgetGrownLists, grownList, hasGrownHere, keepFirstPage, keepGrown, pageOpened } from "./grown-lists"

const first = { items: [1, 2], nextCursor: "a" }
const openedAt = (pathname: string, search = "") => vi.stubGlobal("window", { location: { pathname, search } })

beforeEach(() => openedAt("/listings"))
afterEach(() => vi.unstubAllGlobals())

describe("hasGrownHere", () => {
  it("is about the page on the screen, with its filters", () => {
    openedAt("/listings", "?q=cup")
    expect(hasGrownHere()).toBe(false)
    keepGrown("/listings?q=cup", first, [1, 2, 3], null)
    expect(hasGrownHere()).toBe(true)
    openedAt("/listings")
    expect(hasGrownHere()).toBe(false)
  })

  it("leaves out the feed, which grows by itself", () => {
    openedAt("/feed")
    keepGrown("feed-all", first, [1, 2, 3], null)
    expect(hasGrownHere()).toBe(false)
  })
})

describe("the lists a person comes back to", () => {
  beforeEach(() => {
    forgetGrownLists()
    pageOpened("push")
  })

  it("gives a list back on «Назад» and «Вперёд» only", () => {
    keepGrown("/listings", first, [1, 2, 3, 4], "b")
    expect(grownList("/listings", first)).toBeUndefined()
    pageOpened("replace")
    expect(grownList("/listings", first)).toBeUndefined()
    pageOpened("traverse")
    expect(grownList("/listings", { ...first })).toEqual({ items: [1, 2, 3, 4], cursor: "b" })
    expect(grownList("/listings?q=vase", first)).toBeUndefined()
  })

  it("does not add the kept pages to another first page", () => {
    keepGrown("/listings", first, [1, 2, 3, 4], null)
    pageOpened("traverse")
    expect(grownList("/listings", { items: [9, 1], nextCursor: "c" })).toBeUndefined()
  })

  it("keeps the first page of a list the browser read itself", () => {
    keepFirstPage("feed-all", first)
    expect(firstPageOf("feed-all")).toBeUndefined()
    pageOpened("traverse")
    expect(firstPageOf("feed-all")).toBe(first)
  })

  it("forgets the lists of a prefix, or all of them", () => {
    pageOpened("traverse")
    keepGrown("feed-all", first, [1], null)
    keepFirstPage("feed-all", first)
    keepGrown("/listings", first, [1], null)
    forgetGrownLists("feed-")
    expect(grownList("feed-all", first)).toBeUndefined()
    expect(firstPageOf("feed-all")).toBeUndefined()
    expect(grownList("/listings", first)).toBeDefined()
    forgetGrownLists()
    expect(grownList("/listings", first)).toBeUndefined()
  })

  it("holds a limited number of lists, the last ones", () => {
    pageOpened("traverse")
    for (let at = 0; at <= MOST_LISTS; at += 1) keepGrown(`list-${at}`, first, [at], null)
    expect(grownList("list-0", first)).toBeUndefined()
    expect(grownList("list-1", first)).toBeDefined()
    expect(grownList(`list-${MOST_LISTS}`, first)).toBeDefined()
  })
})
