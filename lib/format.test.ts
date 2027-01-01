import { describe, expect, it } from "vitest"
import {
  BY_AGREEMENT,
  experienceText,
  experienceYears,
  feedbackCountText,
  formatAverage,
  formatListingPrice,
  formatPrice,
  formatPriceFrom,
  pluralRu,
  quoted,
  readyPriceOf,
  siteDay,
  worksCountText,
} from "./format"

// Intl puts a no-break space between the digits and before the sign; the tests compare with a plain one.
const plain = (text: string) => text.replace(/\s/g, " ")

describe("quoted", () => {
  it("puts the words between «…» and gives their own quotes the other form (ADR 0078)", () => {
    expect(quoted("Кружка")).toBe("«Кружка»")
    expect(quoted("Студия «Глина и огонь»")).toBe("«Студия „Глина и огонь“»")
    expect(quoted('Кружка "Утро"')).toBe('«Кружка "Утро"»')
  })
})

describe("siteDay", () => {
  it("is the day of Moscow, as the API counts it: yesterday ends at its midnight, not three hours later (ADR 0085)", () => {
    expect(siteDay(new Date("2026-12-31T20:59:59Z"))).toBe("2026-12-31")
    expect(siteDay(new Date("2026-12-31T21:00:00Z"))).toBe("2027-01-01")
  })
})

describe("formatPrice", () => {
  it("shows kopecks as rubles, with the fraction only when there is one", () => {
    expect(plain(formatPrice(150000))).toBe("1 500 ₽")
    expect(plain(formatPrice(150050))).toBe("1 500,50 ₽")
    expect(plain(formatPrice(0))).toBe("0 ₽")
  })

  it("says 'by agreement' when the creator named no price (OD-20)", () => {
    expect(formatPrice(undefined)).toBe(BY_AGREEMENT)
    expect(formatPrice(null)).toBe(BY_AGREEMENT)
  })

  it("takes the currency of the contract", () => {
    expect(plain(formatPrice(250000, "USD"))).toContain("2 500")
  })
})

describe("formatPriceFrom", () => {
  it("marks a lower bound", () => {
    expect(plain(formatPriceFrom(150000))).toBe("от 1 500 ₽")
  })

  it("says 'by agreement' without a price, with no 'from' in front", () => {
    expect(formatPriceFrom(undefined)).toBe(BY_AGREEMENT)
    expect(formatPriceFrom(null)).toBe(BY_AGREEMENT)
  })
})

describe("readyPriceOf", () => {
  it("names the price only of a ready product that has one (ADR 0063)", () => {
    expect(readyPriceOf({ type: "READY_PRODUCT", priceFromMinor: 150000 })).toBe(150000)
    expect(readyPriceOf({ type: "READY_PRODUCT", priceFromMinor: null })).toBeUndefined()
    expect(readyPriceOf({ type: "READY_PRODUCT" })).toBeUndefined()
    expect(readyPriceOf({ type: "MADE_TO_ORDER", priceFromMinor: 150000 })).toBeUndefined()
  })
})

describe("formatListingPrice", () => {
  it("gives a ready product its price and the other types the price they start from (ADR 0037)", () => {
    expect(plain(formatListingPrice({ type: "READY_PRODUCT", priceFromMinor: 150000, currency: "RUB" }))).toBe("1 500 ₽")
    expect(plain(formatListingPrice({ type: "SERVICE", priceFromMinor: 150000, currency: "RUB" }))).toBe("от 1 500 ₽")
    expect(plain(formatListingPrice({ type: "MADE_TO_ORDER", priceFromMinor: 150000 }))).toBe("от 1 500 ₽")
  })

  it("says 'by agreement' for any type without a price", () => {
    expect(formatListingPrice({ type: "READY_PRODUCT" })).toBe(BY_AGREEMENT)
    expect(formatListingPrice({ type: "SERVICE", priceFromMinor: null })).toBe(BY_AGREEMENT)
  })
})

describe("pluralRu and the texts made with it", () => {
  it("picks the form of the number: 1, 2 to 4, 5 and more, and the teens", () => {
    const forms = ["год", "года", "лет"] as const
    expect([1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 101, 111].map((n) => pluralRu(n, forms))).toEqual([
      "год", "года", "года", "лет", "лет", "лет", "лет", "год", "года", "лет", "год", "лет",
    ])
  })

  it("counts feedback and works", () => {
    expect(feedbackCountText(1)).toBe("1 отзыв")
    expect(feedbackCountText(3)).toBe("3 отзыва")
    expect(feedbackCountText(12)).toBe("12 отзывов")
    expect(worksCountText(21)).toBe("21 работа")
    expect(worksCountText(0)).toBe("0 работ")
  })
})

describe("experience and the average", () => {
  const now = new Date(2026, 10, 19)

  it("counts the years from the year the creator started", () => {
    expect(experienceYears(2016, now)).toBe(10)
    // The new year comes for the server in UTC and for the browsers at once (ADR 0081).
    expect(experienceYears(2016, new Date("2026-12-31T20:59:00Z"))).toBe(10)
    expect(experienceYears(2016, new Date("2026-12-31T21:01:00Z"))).toBe(11)
    expect(experienceText(2016, now)).toBe("Опыт 10 лет")
    expect(experienceText(2025, now)).toBe("Опыт 1 год")
    expect(experienceText(2026, now)).toBe("Опыт меньше года")
    expect(experienceYears(2030, now)).toBe(0)
  })

  it("writes the average with one decimal place and a comma", () => {
    expect(formatAverage(4.8)).toBe("4,8")
    expect(formatAverage(5)).toBe("5,0")
  })
})
