import { describe, expect, it } from "vitest"
import { pauseLimits, pauseProblem, pauseText } from "./order-pause"

describe("the pause of orders (ADR 0065)", () => {
  it("names the day in words, whatever the time zone of the reader", () => {
    expect(pauseText("2027-01-15")).toBe("Не принимает заказы до 15 января")
  })

  it("ends after today and within a year", () => {
    expect(pauseLimits("2026-12-31")).toEqual({ min: "2027-01-01", max: "2027-12-31" })
    expect(pauseProblem("", "2026-12-26")).toBe("Выберите день, с которого вы снова принимаете заказы.")
    expect(pauseProblem("2026-12-26", "2026-12-26")).toBe("Выберите день после сегодняшнего.")
    expect(pauseProblem("2026-12-27", "2026-12-26")).toBeNull()
    expect(pauseProblem("2028-01-15", "2026-12-26")).toBe("Пауза может длиться не больше года.")
  })
})
