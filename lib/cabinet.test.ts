import { describe, expect, it } from "vitest"
import {
  canSubmit,
  countedForMinimum,
  listingPhotosText,
  listingPlaceHint,
  masterHomeOf,
  minorOfRubles,
  placeProblem,
  rublesOfMinor,
  showcasePlaceOf,
  showcaseStepsOf,
  tagsOfText,
  textOfTags,
  wasPublished,
  withOwnCategory,
} from "./cabinet"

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

describe("listingPhotosText", () => {
  it("says how many photos there are and how many of them nobody sees", () => {
    const photos = (...statuses: ("APPROVED" | "PENDING" | "REJECTED")[]) => statuses.map((reviewStatus) => ({ reviewStatus }))
    expect(listingPhotosText([])).toBe("без фото")
    expect(listingPhotosText(photos("APPROVED", "APPROVED"))).toBe("2 фото")
    expect(listingPhotosText(photos("APPROVED", "PENDING", "REJECTED"))).toBe("3 фото, 1 на проверке, 1 отклонено")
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
    const steps = showcaseStepsOf(["DISPLAY_NAME", "CATEGORY", "PLACE", "LISTING_MIN_1", "PORTFOLIO_MIN_3"], { works: 0, listings: 0 })

    expect(titles(steps)).toEqual([
      ["Название, категория и город", false],
      ["Три работы в портфолио", false],
      ["Услуга или товар", false],
      ["Отправка на проверку", false],
    ])
    expect(steps[0]?.notes).toEqual(["Укажите название витрины", "Выберите категорию", "Укажите свой город или отметьте, что работаете по всей стране"])
    expect(steps[1]?.notes).toEqual(["Добавьте не менее трёх работ в портфолио", "Добавлено 0 из 3"])
    expect(steps[2]?.notes).toEqual(["Добавьте хотя бы одну позицию"])
    expect(steps[3]?.notes).toEqual(["Станет доступна, когда будут готовы шаги выше."])
    expect(steps[3]?.href).toBeUndefined()
  })

  it("marks the steps done from the checklist and shows what was done", () => {
    const steps = showcaseStepsOf(["PORTFOLIO_MIN_3"], { displayName: "Студия Анны", categoryName: "Керамика", place: "Казань", works: 2, listings: 1 })

    expect(steps.map((step) => step.done)).toEqual([true, false, true, false])
    expect(steps[0]).toMatchObject({ notes: ["Студия Анны · Керамика · Казань"], action: "Изменить профиль" })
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

describe("the place of a showcase (ADR 0065)", () => {
  const city = { id: "0192f1c6-2222-7000-8000-000000000002", name: "Казань" }

  it("is a city, the whole country or not chosen yet", () => {
    expect(showcasePlaceOf({ city, nationwide: false })).toEqual({ where: "CITY", city })
    expect(showcasePlaceOf({ nationwide: true })).toEqual({ where: "NATIONWIDE", city: null })
    expect(showcasePlaceOf({})).toEqual({ where: "", city: null })
  })

  it("asks for the city only of the person who has chosen a city", () => {
    expect(placeProblem({ where: "CITY", city: null })).toBe("Найдите свой город и выберите его из списка.")
    expect(placeProblem({ where: "CITY", city })).toBeNull()
    expect(placeProblem({ where: "NATIONWIDE", city: null })).toBeNull()
    expect(placeProblem({ where: "", city: null })).toBeNull()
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

describe("withOwnCategory", () => {
  const child = { id: "c1", slug: "c1", name: "Реализм" }
  const offered = [{ id: "a", slug: "a", name: "Тату", children: [child], features: [] }]
  const ref = (id: string) => ({ id, slug: id, name: id })

  it("changes nothing for a thing without a category or with an offered one", () => {
    expect(withOwnCategory(offered, undefined)).toEqual(offered)
    expect(withOwnCategory(offered, { category: ref("a"), subcategory: child })).toEqual(offered)
  })

  it("waits for the list: no form is shown with the hidden category alone", () => {
    expect(withOwnCategory([], { category: ref("b") })).toEqual([])
  })

  it("puts a hidden category back with its subcategory and the options of the listing", () => {
    const features = [{ id: "f", name: "Размер", options: [{ id: "o", name: "Большой" }] }]
    const result = withOwnCategory(offered, { category: ref("b"), subcategory: ref("b1"), features })
    expect(result.map((category) => category.id)).toEqual(["a", "b"])
    expect(result[1]?.children).toEqual([ref("b1")])
    expect(result[1]?.features).toEqual([{ ...features[0], kind: "MANY", listingTypes: [] }])
  })

  it("puts a hidden subcategory back into an offered category", () => {
    const result = withOwnCategory(offered, { category: ref("a"), subcategory: ref("c2") })
    expect(result[0]?.children.map((entry) => entry.id)).toEqual(["c1", "c2"])
  })
})

describe("listingPlaceHint", () => {
  it("says where a listing without a city is found: where its showcase is (ADR 0077)", () => {
    expect(listingPlaceHint({ city: { id: "0192f1c6-2222-7000-8000-000000000002", name: "Казань" }, nationwide: false })).toBe("Пусто — как у витрины: Казань.")
    expect(listingPlaceHint({ nationwide: true })).toBe("Пусто — по всей стране, как у витрины.")
    expect(listingPlaceHint({ nationwide: false })).toContain("не найдут по городу")
  })
})

const SHOWCASE = "0192f1c6-1111-7000-8000-000000000001"

describe("masterHomeOf", () => {
  it("sends a master to the showcase the public sees", () => {
    expect(masterHomeOf({ id: SHOWCASE, status: "PUBLISHED", suspensionReasons: [] })).toBe(`/creators/${SHOWCASE}`)
  })

  it("sends a master to the cabinet while the public cannot see the showcase", () => {
    for (const status of ["DRAFT", "PENDING_REVIEW", "REJECTED", "WITHDRAWN"]) {
      expect(masterHomeOf({ id: SHOWCASE, status, suspensionReasons: [] })).toBe("/cabinet")
    }
    expect(masterHomeOf({ id: SHOWCASE, status: "PUBLISHED", suspensionReasons: ["ADMIN"] })).toBe("/cabinet")
  })
})
