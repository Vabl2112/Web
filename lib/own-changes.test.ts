import { describe, expect, it } from "vitest"
import { isUnchanged, ownChangesOver } from "./own-changes"

const BASE = { title: "Кружка", price: "2500", city: { id: "1", name: "Тында" } as { id: string; name: string } | null, options: ["a"] }

describe("ownChangesOver", () => {
  it("keeps what was changed elsewhere and lays over it what the person has changed", () => {
    const typed = { ...BASE, title: "Кружка синяя" }
    const now = { ...BASE, price: "9900", options: ["a", "b"] }
    expect(ownChangesOver(BASE, typed, now)).toEqual({ ...BASE, title: "Кружка синяя", price: "9900", options: ["a", "b"] })
  })

  it("gives the word to the person about a field that both have changed", () => {
    expect(ownChangesOver(BASE, { ...BASE, price: "3000" }, { ...BASE, price: "9900" }).price).toBe("3000")
  })

  it("takes a field as a whole and lets it be cleared", () => {
    const moved = ownChangesOver(BASE, { ...BASE, city: { id: "2", name: "Чита" } }, { ...BASE, city: { id: "3", name: "Омск" } })
    expect(moved.city).toEqual({ id: "2", name: "Чита" })
    expect(ownChangesOver(BASE, { ...BASE, city: null }, { ...BASE, title: "Чашка" })).toEqual({ ...BASE, title: "Чашка", city: null })
  })

  it("works for a form of one text", () => {
    expect(ownChangesOver("Спасибо", "Спасибо", "Спасибо!")).toBe("Спасибо!")
    expect(ownChangesOver("Спасибо", "Рады помочь", "Спасибо!")).toBe("Рады помочь")
  })
})

describe("isUnchanged", () => {
  it("sees a form that says what it began with", () => {
    expect(isUnchanged(BASE, { ...BASE, options: ["a"] })).toBe(true)
    expect(isUnchanged(BASE, { ...BASE, title: "" })).toBe(false)
    expect(isUnchanged("", "x")).toBe(false)
  })
})
