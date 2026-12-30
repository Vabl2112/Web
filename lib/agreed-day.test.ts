import { describe, expect, it } from "vitest"
import { agreedDayLimits, agreedDayProblem } from "@/lib/agreed-day"

describe("the day of a wish and of a promise (ADR 0080)", () => {
  it("is today or later, and none at all is fine", () => {
    expect(agreedDayProblem("", "2026-12-25")).toBeUndefined()
    expect(agreedDayProblem("2026-12-25", "2026-12-25")).toBeUndefined()
    expect(agreedDayProblem("2026-12-24", "2026-12-25")).toContain("Эта дата уже прошла.")
  })

  it("is not later than in five years, also with a year of five digits", () => {
    expect(agreedDayProblem("2031-12-25", "2026-12-25")).toBeUndefined()
    expect(agreedDayProblem("2031-12-26", "2026-12-25")).toContain("Проверьте год")
    expect(agreedDayProblem("2062-01-10", "2026-12-25")).toContain("Проверьте год")
    expect(agreedDayProblem("20270-01-10", "2026-12-25")).toContain("Проверьте год")
  })

  it("gives the field its bounds, from a leap day too", () => {
    expect(agreedDayLimits("2026-12-25")).toEqual({ min: "2026-12-25", max: "2031-12-25" })
    expect(agreedDayLimits("2028-02-29")).toEqual({ min: "2028-02-29", max: "2033-02-28" })
  })
})
