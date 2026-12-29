import { describe, expect, it } from "vitest"
import { formatCount, listingCountText } from "./format"
import { isModest, statItemsOf } from "./stats"

describe("statItemsOf", () => {
  it("writes the four numbers of the first front page from the real ones", () => {
    expect(statItemsOf({ creators: 128, works: 12345, listings: 2, feedbackCount: 31, averageRating: 4.8 })).toEqual([
      { value: "128", label: "Мастеров" },
      { value: "12 345", label: "Работ в галерее" },
      { value: "2", label: "Позиции в каталоге" },
      { value: "4,8", label: "Средний рейтинг" },
    ])
  })

  it("leaves out a count of nothing and the rating without feedback", () => {
    expect(statItemsOf({ creators: 1, works: 0, listings: 21, feedbackCount: 0 })).toEqual([
      { value: "1", label: "Мастер" },
      { value: "21", label: "Позиция в каталоге" },
    ])
    expect(statItemsOf({ creators: 0, works: 0, listings: 0, feedbackCount: 0 })).toEqual([])
  })
})

describe("isModest", () => {
  it("keeps the big figures for a platform with many masters", () => {
    expect([1, 49, 50, 128].map((creators) => isModest({ creators }))).toEqual([true, true, false, false])
  })
})

describe("formatCount", () => {
  it("groups the thousands with a plain space", () => {
    expect([5, 1000, 25000, 1234567].map(formatCount)).toEqual(["5", "1 000", "25 000", "1 234 567"])
    expect(listingCountText(10387)).toBe("10 387 позиций")
  })
})
