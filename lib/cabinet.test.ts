import { describe, expect, it } from "vitest"
import { canSubmit, countedForMinimum, minorOfRubles, rublesOfMinor, showcaseStepsOf, tagsOfText, textOfTags, wasPublished } from "./cabinet"

describe("minorOfRubles", () => {
  it("turns rubles into kopecks", () => {
    expect(minorOfRubles("1500")).toBe(150000)
    expect(minorOfRubles("1 500,50")).toBe(150050)
    expect(minorOfRubles("0.1")).toBe(10)
    expect(minorOfRubles("1500.5")).toBe(150050)
  })

  it("is nothing for an empty field, which means 'by agreement'", () => {
    expect(minorOfRubles("")).toBeUndefined()
    expect(minorOfRubles("   ")).toBeUndefined()
  })

  it("is null for text that is not a price", () => {
    for (const text of ["abc", "-5", "1,234", "1e5", "12 ₽", "1.2.3"]) {
      expect(minorOfRubles(text)).toBeNull()
    }
  })
})

describe("rublesOfMinor", () => {
  it("is the text to edit: whole rubles without kopecks", () => {
    expect(rublesOfMinor(150000)).toBe("1500")
    expect(rublesOfMinor(150050)).toBe("1500,50")
    expect(rublesOfMinor(5)).toBe("0,05")
    expect(rublesOfMinor(undefined)).toBe("")
  })

  it("gives back what minorOfRubles took", () => {
    for (const minor of [0, 5, 100, 150050, 99999999]) {
      expect(minorOfRubles(rublesOfMinor(minor))).toBe(minor)
    }
  })
})

describe("tagsOfText", () => {
  it("splits by commas, trims, drops empty ones and repeats", () => {
    expect(tagsOfText(" кружки, ручная работа,, кружки ,")).toEqual(["кружки", "ручная работа"])
    expect(tagsOfText("")).toEqual([])
  })

  it("gives back what textOfTags made", () => {
    expect(tagsOfText(textOfTags(["a", "b c"]))).toEqual(["a", "b c"])
  })
})

describe("canSubmit", () => {
  it("is true for a draft and a rejected showcase only", () => {
    expect(canSubmit("DRAFT")).toBe(true)
    expect(canSubmit("REJECTED")).toBe(true)
    for (const status of ["PENDING_REVIEW", "PUBLISHED", "WITHDRAWN"] as const) {
      expect(canSubmit(status)).toBe(false)
    }
  })
})

// The first steps of a new master (ADR 0041).
describe("showcaseStepsOf", () => {
  const titles = (steps: { title: string; done: boolean }[]) => steps.map((step) => [step.title, step.done])

  it("names exactly what an empty showcase lacks, in the order of the steps, and the submission comes last", () => {
    const steps = showcaseStepsOf(["DISPLAY_NAME", "CATEGORY", "LISTING_MIN_1", "PORTFOLIO_MIN_3"], { works: 0, listings: 0 })

    expect(titles(steps)).toEqual([
      ["Название и категория", false],
      ["Три работы в портфолио", false],
      ["Услуга или товар", false],
      ["Отправка на проверку", false],
    ])
    expect(steps[0]?.notes).toEqual(["Укажите название витрины", "Выберите категорию"])
    expect(steps[1]?.notes).toEqual(["Добавьте не менее трёх работ в портфолио", "Добавлено 0 из 3"])
    expect(steps[2]?.notes).toEqual(["Добавьте хотя бы одну позицию"])
    expect(steps[3]?.notes).toEqual(["Станет доступна, когда будут готовы шаги выше."])
    expect(steps[3]?.href).toBeUndefined()
  })

  it("marks the steps done from the checklist and shows what was done", () => {
    const steps = showcaseStepsOf(["PORTFOLIO_MIN_3"], { displayName: "Студия Анны", categoryName: "Керамика", works: 2, listings: 1 })

    expect(steps.map((step) => step.done)).toEqual([true, false, true, false])
    expect(steps[0]).toMatchObject({ notes: ["Студия Анны · Керамика"], action: "Изменить профиль" })
    expect(steps[1]?.notes).toEqual(["Добавьте не менее трёх работ в портфолио", "Добавлено 2 из 3"])
    expect(steps[2]?.notes).toEqual(["Добавлено: 1"])
  })

  it("says that everything is ready when nothing is missing", () => {
    const steps = showcaseStepsOf([], { displayName: "Студия", categoryName: "Керамика", works: 4, listings: 2 })

    expect(steps.slice(0, 3).every((step) => step.done)).toBe(true)
    expect(steps[1]?.notes).toEqual(["Добавлено: 4"])
    expect(steps[3]?.notes[0]).toBe("Всё готово: витрину можно отправить на проверку.")
  })
})

describe("countedForMinimum", () => {
  it("counts what was not refused, as the backend does for a showcase that is not out", () => {
    expect(countedForMinimum([{ reviewStatus: "PENDING" }, { reviewStatus: "APPROVED" }, { reviewStatus: "REJECTED" }])).toBe(2)
    expect(countedForMinimum(undefined)).toBe(0)
  })
})

describe("wasPublished", () => {
  it("is true for a published showcase and for one that was out before, false for one that never was", () => {
    expect(wasPublished({ status: "PUBLISHED" })).toBe(true)
    expect(wasPublished({ status: "WITHDRAWN", publishedAt: "2026-12-01T10:00:00Z" })).toBe(true)
    expect(wasPublished({ status: "DRAFT" })).toBe(false)
    expect(wasPublished({ status: "PENDING_REVIEW" })).toBe(false)
    expect(wasPublished({ status: "REJECTED" })).toBe(false)
  })
})
