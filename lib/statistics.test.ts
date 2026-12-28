import { describe, expect, it } from "vitest"
import {
  DEFAULT_WEEKS,
  comparisonOf,
  monthParamOf,
  monthValueOf,
  objectNameOf,
  replyTimeOf,
  shareOf,
  totalsOf,
  weekLabel,
  weekTick,
  weeksOf,
} from "@/lib/statistics"

describe("statistics of a master", () => {
  it("names a week by its days", () => {
    expect(weekLabel("2026-12-07")).toBe("7–13 дек.")
    expect(weekLabel("2026-12-28")).toBe("28 дек. – 3 янв.")
    expect(weekTick("2026-12-28")).toBe("28 дек.")
  })

  it("sums the period", () => {
    const week = { weekStart: "2026-12-07", views: 3, writes: 1, conversations: 1, orders: 0, subscribers: 1 }
    expect(totalsOf([week, { ...week, weekStart: "2026-12-14", orders: 2 }])).toEqual({
      views: 6,
      writes: 2,
      conversations: 2,
      orders: 2,
      subscribers: 2,
    })
    expect(totalsOf([])).toEqual({ views: 0, writes: 0, conversations: 0, orders: 0, subscribers: 0 })
  })

  it("compares a sum with the period before", () => {
    expect(comparisonOf(42, 30)).toBe("прошлый период: 30, +40%")
    expect(comparisonOf(15, 30)).toBe("прошлый период: 30, −50%")
    expect(comparisonOf(30, 30)).toBe("прошлый период: 30, без изменений")
    expect(comparisonOf(5, 0)).toBe("в прошлом периоде 0")
    expect(comparisonOf(0, 0)).toBe("в прошлом периоде тоже 0")
  })

  it("shows a share only when there is a whole", () => {
    expect(shareOf(5, 42)).toBe("12%")
    expect(shareOf(2, 2)).toBe("100%")
    expect(shareOf(0, 0)).toBeNull()
    expect(shareOf(3, 2)).toBeNull()
  })

  it("names the parts of a showcase", () => {
    const part = { id: "0193a6f0-7c1e-7b52-9d43-5e1f2a3b4c5d", views: 1, writes: 0, removed: false }
    expect(objectNameOf({ ...part, subject: "CREATOR" })).toBe("Витрина")
    expect(objectNameOf({ ...part, subject: "LISTING", title: "Кружка" })).toBe("Позиция: Кружка")
    expect(objectNameOf({ ...part, subject: "LISTING", removed: true })).toBe("Удалённая позиция")
    expect(objectNameOf({ ...part, subject: "POST", title: "Новая партия" })).toBe("Пост: Новая партия")
    expect(objectNameOf({ ...part, subject: "POST" })).toBe("Пост с фото")
    expect(objectNameOf({ ...part, subject: "POST", removed: true })).toBe("Удалённый пост")
  })

  it("tells the time to answer in words", () => {
    expect(replyTimeOf(0)).toBe("меньше минуты")
    expect(replyTimeOf(35)).toBe("35 мин")
    expect(replyTimeOf(120)).toBe("2 ч")
    expect(replyTimeOf(125)).toBe("2 ч 5 мин")
    expect(replyTimeOf(1620)).toBe("1 д 3 ч")
    expect(replyTimeOf(2880)).toBe("2 д")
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
