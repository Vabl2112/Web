import { describe, expect, it } from "vitest"
import { DEFAULT_WEEKS, monthParamOf, monthValueOf, totalsOf, weekLabel, weeksOf } from "@/lib/statistics"

describe("statistics of a master", () => {
  it("names a week by its days", () => {
    expect(weekLabel("2026-12-07")).toBe("7–13 дек.")
    expect(weekLabel("2026-12-28")).toBe("28 дек. – 3 янв.")
  })

  it("sums the period", () => {
    const week = { weekStart: "2026-12-07", views: 3, writes: 1, conversations: 1, orders: 0 }
    expect(totalsOf([week, { ...week, weekStart: "2026-12-14", orders: 2 }])).toEqual({ views: 6, writes: 2, conversations: 2, orders: 2 })
    expect(totalsOf([])).toEqual({ views: 0, writes: 0, conversations: 0, orders: 0 })
  })

  it("asks only for the periods it offers", () => {
    expect(weeksOf("4")).toBe(4)
    expect(weeksOf("12")).toBe(12)
    expect(weeksOf("13")).toBe(DEFAULT_WEEKS)
    expect(weeksOf(null)).toBe(DEFAULT_WEEKS)
  })
})

describe("the month of the search report", () => {
  it("turns a month field into the first day and back", () => {
    expect(monthValueOf(new Date("2026-12-10T23:30:00Z"))).toBe("2026-12")
    expect(monthParamOf("2026-12")).toBe("2026-12-01")
    expect(monthParamOf("2026-13")).toBeNull()
    expect(monthParamOf("")).toBeNull()
  })
})
