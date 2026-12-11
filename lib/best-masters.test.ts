import { describe, expect, it } from "vitest"
import type { CreatorSummary } from "@/lib/catalog"
import { bestMasters, weightedRating } from "./best-masters"

function creator(n: number, rating?: CreatorSummary["rating"]): CreatorSummary {
  return {
    id: `0192f1c6-1111-7000-8000-${String(n).padStart(12, "0")}`,
    displayName: `Мастер ${n}`,
    category: { id: "0192f1c6-2222-7000-8000-000000000001", slug: "ceramics", name: "Керамика" },
    tags: [],
    verified: false,
    worksCount: 3,
    rating,
  }
}

describe("weightedRating", () => {
  it("pulls a few stars towards the average of the platform and gives nothing without feedback", () => {
    expect(weightedRating(creator(1, { average: 5, count: 1 }), 4.5)).toBeCloseTo((5 + 4.5 * 5) / 6)
    expect(weightedRating(creator(2), 4.5)).toBeUndefined()
    expect(weightedRating(creator(3, { average: 4, count: 0 }), 4.5)).toBeUndefined()
  })
})

describe("bestMasters", () => {
  it("puts many good feedbacks above one perfect one and leaves out the showcases without feedback", () => {
    const one = creator(1, { average: 5, count: 1 })
    const many = creator(2, { average: 4.9, count: 10 })
    const none = creator(3)
    const fewer = creator(4, { average: 4.7, count: 3 })

    expect(bestMasters([one, none, many, fewer], 4.6, 3).map((c) => c.displayName)).toEqual(["Мастер 2", "Мастер 1", "Мастер 4"])
    expect(bestMasters([none], 4.6, 3)).toEqual([])
  })

  it("takes the given number, and the order of the API breaks a tie", () => {
    const a = creator(1, { average: 4.8, count: 4 })
    const b = creator(2, { average: 4.8, count: 4 })
    const c = creator(3, { average: 4.2, count: 2 })

    expect(bestMasters([b, a, c], undefined, 2)).toEqual([b, a])
  })
})
