import { describe, expect, it } from "vitest"
import { type Calculator, type CalculatorParameter, initialAnswers, priceOf } from "@/lib/calculator"
import { CURRENCIES, MAX_OPTIONS, MAX_PARAMETERS, MAX_RATES, formulaProblem, unusedNames } from "@/lib/calculator-draft"
import { GENERAL, TEMPLATES, offeredTemplates } from "@/lib/calculator-templates"

/** Every answer of a choice, and the ends of a slider. */
const answersOf = (parameter: CalculatorParameter) => (parameter.kind === "SLIDER" ? [parameter.min!, parameter.max!] : parameter.options!.map((_, index) => index))

function* everyAnswer(calculator: Calculator, at = 0, soFar: Record<string, number> = {}): Generator<Record<string, number>> {
  const parameter = calculator.parameters[at]
  if (!parameter) yield soFar
  else for (const answer of answersOf(parameter)) yield* everyAnswer(calculator, at + 1, { ...soFar, [parameter.id]: answer })
}

describe("the templates of the calculator (AC-75)", () => {
  it.each([GENERAL, ...TEMPLATES].map((template) => [template.slug ?? "any", template.calculator] as const))("%s is a sound calculator that uses all it has", (_, calculator) => {
    expect(formulaProblem(calculator)).toBeNull()
    expect([...unusedNames(calculator)]).toEqual([])
    expect(CURRENCIES).toContain(calculator.currency)
    expect(calculator.formula.length).toBeLessThanOrEqual(300)
    expect(calculator.parameters.length).toBeLessThanOrEqual(MAX_PARAMETERS)
    expect(calculator.rates!.length).toBeGreaterThan(0)
    expect(calculator.rates!.length).toBeLessThanOrEqual(MAX_RATES)
    const names = [...calculator.parameters, ...calculator.rates!].map(({ id }) => id)
    expect(new Set(names).size).toBe(names.length)
    for (const name of names) expect(name).toMatch(/^(?!min$|max$)[a-z][a-z0-9_]{0,31}$/)
    for (const { label } of [...calculator.parameters, ...calculator.rates!]) expect(label.length).toBeLessThanOrEqual(60)
    for (const parameter of calculator.parameters) {
      if (parameter.kind === "CHOICE") {
        expect(parameter.options!.length).toBeLessThanOrEqual(MAX_OPTIONS)
        for (const option of parameter.options!) expect(option.label.length).toBeLessThanOrEqual(40)
      } else {
        expect((parameter.max! - parameter.min!) % parameter.step!).toBe(0)
        expect((parameter.defaultValue! - parameter.min!) % parameter.step!).toBe(0)
      }
    }
  })

  it.each([GENERAL, ...TEMPLATES].map((template) => [template.slug ?? "any", template.calculator] as const))("%s gives a price for every answer, and a higher price of the master never makes it lower", (_, calculator) => {
    expect(priceOf(calculator, initialAnswers(calculator))).toBeGreaterThan(0)
    const dearer = { ...calculator, rates: calculator.rates!.map((rate) => ({ ...rate, value: rate.value * 2 })) }
    for (const answers of everyAnswer(calculator)) {
      const price = priceOf(calculator, answers)
      expect(price).toBeGreaterThan(0)
      expect(priceOf(dearer, answers)).toBeGreaterThan(price!)
    }
  })

  it("has one template for a category", () => {
    const slugs = TEMPLATES.map(({ slug }) => slug)
    expect(new Set(slugs).size).toBe(slugs.length)
  })
})

describe("the templates a master is offered (AC-75)", () => {
  const categories = [
    { slug: "art", name: "Арт" },
    { slug: "ceramics", name: "Посуда" },
    { slug: "other", name: "Другое" },
  ]
  const names = (own?: { slug: string; name: string }) => offeredTemplates(categories, own).map((template) => template.name)

  it("begin with the own category and the general one, under the names of the list of categories", () => {
    expect(names({ slug: "ceramics", name: "Посуда" })).toEqual(["Посуда", "Любая работа", "Арт"])
    expect(offeredTemplates(categories, categories[1])[0]).toMatchObject({ key: "ceramics", own: true })
  })

  it("begin with the general one when the category has no template", () => {
    expect(names({ slug: "other", name: "Другое" })).toEqual(["Любая работа", "Арт", "Посуда"])
    expect(names()).toEqual(["Любая работа", "Арт", "Посуда"])
  })

  it("have a hidden category only for the master who has it", () => {
    expect(names({ slug: "wood", name: "Дерево" })).toEqual(["Дерево", "Любая работа", "Арт", "Посуда"])
    expect(names()).not.toContain("Дерево")
  })
})
