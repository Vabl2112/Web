import { describe, expect, it } from "vitest"
import { DEFAULT_HERO, DEFAULT_WHY, frontPageRequest, frontPageSchema, frontPageValuesOf, shownFrontPage } from "./front-page"

describe("the front page of the administrator", () => {
  it("shows the texts of the web until they are changed, part by part", () => {
    expect(shownFrontPage()).toEqual({ hero: DEFAULT_HERO, why: DEFAULT_WHY, hiddenSections: [] })
    const hero = { ...DEFAULT_HERO, title: "Найдите" }
    expect(shownFrontPage({ hero, hiddenSections: ["STATS"] })).toEqual({ hero, why: DEFAULT_WHY, hiddenSections: ["STATS"] })
  })

  it("sends only what differs from the texts of the web", () => {
    const values = frontPageValuesOf({ hiddenSections: ["GALLERY"] })
    expect(frontPageRequest(values)).toEqual({ hiddenSections: ["GALLERY"] })
    const changed = frontPageRequest({ ...values, hero: { ...values.hero, highlight: "керамиста", details: "" } })
    expect(changed.hero?.highlight).toBe("керамиста")
    expect(changed.hero).not.toHaveProperty("details")
    expect(changed).not.toHaveProperty("why")
  })

  it("reads back what it sends", () => {
    const values = frontPageValuesOf({ hiddenSections: [] })
    const why = { ...values.why, reasons: values.why.reasons.map((reason, at) => (at === 2 ? { ...reason, title: "Отзывы" } : reason)) }
    expect(frontPageValuesOf(frontPageRequest({ ...values, why }))).toEqual({ ...values, why })
  })

  it("its own texts fit the limits, a blank one does not", () => {
    const values = frontPageValuesOf({ hiddenSections: [] })
    expect(frontPageSchema.safeParse(values).success).toBe(true)
    expect(frontPageSchema.safeParse({ ...values, hero: { ...values.hero, badge: "  " } }).success).toBe(false)
  })
})
