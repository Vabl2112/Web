import { describe, expect, it } from "vitest"
import type { Calculator } from "@/lib/calculator"
import { emptyNumbers, formulaProblem, freeId, inRubles, newChoice, newRate, newSlider, outlineOf, unusedNames, withKind } from "@/lib/calculator-draft"

const draft: Calculator = {
  title: "Цена",
  currency: "RUB",
  formula: "max(least, amount * 500) * level",
  parameters: [newSlider("amount"), newChoice("level")],
  rates: [newRate("least")],
}

describe("the draft of a calculator", () => {
  it("has no problem when the formula names the questions and the prices of the creator (AC-75)", () => {
    expect(formulaProblem(draft)).toBeNull()
    expect(formulaProblem({ ...draft, rates: undefined })).toMatch(/least/)
  })

  it("counts in rubles, whatever it was made in, and changes nothing else (ADR 0077)", () => {
    expect(inRubles(draft)).toEqual(draft)
    expect(inRubles({ ...draft, currency: "KZT" })).toEqual(draft)
  })

  it("gives a new question and a new price a name that neither a question nor a price has", () => {
    expect(freeId(draft, "q")).toBe("q1")
    expect(freeId({ ...draft, parameters: [newSlider("q1"), newChoice("q3")], rates: [newRate("q2")] }, "q")).toBe("q4")
    expect(freeId({ ...draft, parameters: [newSlider("price1")], rates: undefined }, "price")).toBe("price2")
  })

  it("tells which names change nothing, and none while the formula does not read", () => {
    expect([...unusedNames(draft)]).toEqual([])
    expect([...unusedNames({ ...draft, formula: "amount * 500" })]).toEqual(["level", "least"])
    expect([...unusedNames({ ...draft, formula: "amount *" })]).toEqual([])
  })

  it("asks for the numbers that were left empty, by the names the server gives the fields", () => {
    expect(emptyNumbers(draft)).toEqual({})
    const options = [{ label: "Да", value: 1 }, { label: "Нет", value: Number.NaN }]
    const empty = { ...draft, parameters: [draft.parameters[0]!, { ...newChoice("level"), options }], rates: [{ ...newRate("least"), value: Number.NaN }] }
    expect(Object.keys(emptyNumbers(empty))).toEqual(["rates[0].value", "parameters[1].options[1].value"])
  })

  it("tells a question in a line", () => {
    expect(outlineOf({ ...newSlider("size"), unit: "см" })).toBe("От 1 до 10 см")
    expect(outlineOf({ ...newChoice("level"), options: [{ label: "Контур", value: 1 }, { label: "Тени", value: 1.5 }] })).toBe("Контур (1), Тени (1,5)")
  })

  it("keeps the label and the name when the kind changes and drops the fields of the old kind", () => {
    const slider = { ...newSlider("size"), label: "Размер", unit: "см" }

    const choice = withKind(slider, "CHOICE")

    expect(choice).toMatchObject({ id: "size", label: "Размер", kind: "CHOICE" })
    expect(choice.options).toHaveLength(2)
    expect(choice.min).toBeUndefined()
    expect(choice.unit).toBeUndefined()
    expect(withKind(choice, "CHOICE")).toBe(choice)
  })

  it("tells a formula that does not read, a name that is not a question and a function that does not exist", () => {
    expect(formulaProblem({ ...draft, formula: "amount *" })).toMatch(/не удалось прочитать/)
    expect(formulaProblem({ ...draft, formula: "amount * colour" })).toMatch(/colour/)
    expect(formulaProblem({ ...draft, formula: "sqrt(amount)" })).toMatch(/функци/)
  })
})
