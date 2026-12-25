import { describe, expect, it } from "vitest"
import type { Category, CreatorSummary } from "@/lib/catalog"
import { landingCategories, landingMasters } from "./landing-data"

const category = (name: string) => ({ id: name, slug: name, name, children: [], features: [] }) as unknown as Category
const master = (id: string, categoryId: string) => ({ id, category: { id: categoryId, slug: categoryId, name: categoryId } }) as CreatorSummary
const CATEGORIES = ["art", "ceramics", "wood"].map(category)
const names = (list: { name: string }[]) => list.map(({ name }) => name)

describe("landingMasters", () => {
  it("fills the row of three or leaves it out", () => {
    const masters = ["a", "b", "c", "d"].map((id) => master(id, "art"))
    expect(landingMasters(masters).map(({ id }) => id)).toEqual(["a", "b", "c"])
    expect(landingMasters(masters.slice(0, 2))).toEqual([])
  })
})

describe("landingCategories", () => {
  it("offers only the categories where somebody works, in their own order", () => {
    const work = { category: { id: "ceramics", slug: "ceramics", name: "ceramics" } }
    expect(names(landingCategories(CATEGORIES, [master("a", "wood")], [work]))).toEqual(["ceramics", "wood"])
    expect(landingCategories(CATEGORIES, [], [])).toEqual([])
  })
})
