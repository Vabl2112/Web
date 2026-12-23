import { describe, expect, it } from "vitest"
import { ViewMemory, markedSource, sourceOfPage } from "@/lib/views"

describe("the source of a link (ADR 0032)", () => {
  it("is decided by the page the link stands on", () => {
    expect(sourceOfPage("/feed", "")).toBe("FEED")
    expect(sourceOfPage("/listings", "?q=кружка")).toBe("SEARCH")
    expect(sourceOfPage("/creators", "?q=%20%20")).toBe("CATALOG")
    expect(sourceOfPage("/listings", "?categoryId=1")).toBe("CATALOG")
    expect(sourceOfPage("/listings/category/ceramics/tableware", "")).toBe("CATALOG")
    expect(sourceOfPage("/creators/category/ceramics", "?q=ваза")).toBe("SEARCH")
    expect(sourceOfPage("/gallery/category/ceramics", "")).toBe("CATALOG")
    expect(sourceOfPage("/", "")).toBe("CATALOG")
    expect(sourceOfPage("/gallery", "")).toBe("CATALOG")
    expect(sourceOfPage("/creators/abc", "")).toBe("SHOWCASE")
    expect(sourceOfPage("/listings/abc", "")).toBe("SHOWCASE")
    expect(sourceOfPage("/cabinet/subscriptions", "")).toBe("DIRECT")
  })

  it("is taken from a mark only when the mark is a source", () => {
    expect(markedSource("SIMILAR")).toBe("SIMILAR")
    expect(markedSource("NEARBY")).toBeNull()
    expect(markedSource(null)).toBeNull()
  })
})

describe("the memory of a tab", () => {
  it("gives a page the source of the link that opened it, and direct otherwise", () => {
    const memory = new ViewMemory()
    memory.leave("/listings/a", "SIMILAR")
    expect(memory.arrive("/listings/a")).toBe("SIMILAR")
    expect(memory.arrive("/listings/b")).toBe("DIRECT")
    // Back to a page: it keeps the source it was opened with.
    expect(memory.arrive("/listings/a")).toBe("SIMILAR")
    expect(memory.arrivalOf("/listings/a")).toBe("SIMILAR")
    expect(memory.arrivalOf("/listings/c")).toBeNull()
  })

  it("does not let a link that led elsewhere decide", () => {
    const memory = new ViewMemory()
    memory.leave("/creators/x", "FEED")
    expect(memory.arrive("/listings/a")).toBe("DIRECT")
    expect(memory.arrive("/creators/x")).toBe("DIRECT")
  })

  it("reports a thing once per tab", () => {
    const memory = new ViewMemory()
    const view = { subject: "LISTING" as const, id: "a", source: "FEED" as const, event: "VIEW" as const }
    expect(memory.firstTime(view)).toBe(true)
    expect(memory.firstTime({ ...view, source: "SEARCH" })).toBe(false)
    expect(memory.firstTime({ ...view, event: "WRITE" })).toBe(true)
  })
})
