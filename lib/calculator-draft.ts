import { type Calculator, type CalculatorParameter, type CalculatorRate, FormulaError, parseFormula } from "@/lib/calculator"

export const MAX_PARAMETERS = 8
export const MAX_RATES = 8
export const MAX_OPTIONS = 12

/** Everything on the site is in rubles, and so is a calculator: one that was made in another currency becomes one in rubles when it is saved (ADR 0077). */
export const inRubles = (calculator: Calculator): Calculator => ({ ...calculator, currency: "RUB" })

export function newSlider(id: string): CalculatorParameter {
  return { id, label: "Новый вопрос", kind: "SLIDER", min: 1, max: 10, step: 1, defaultValue: 1 }
}

export function newChoice(id: string): CalculatorParameter {
  return {
    id,
    label: "Новый вопрос",
    kind: "CHOICE",
    options: [
      { label: "Вариант 1", value: 1 },
      { label: "Вариант 2", value: 2 },
    ],
    defaultOption: 0,
  }
}

export function newRate(id: string): CalculatorRate {
  return { id, label: "Новая цена", value: 1000 }
}

/** The names that the formula may use: those of the questions and of the prices of the creator. */
function namesOf(calculator: Calculator): string[] {
  return [...calculator.parameters, ...(calculator.rates ?? [])].map(({ id }) => id)
}

/** A name for a new question or price that nothing in the calculator has: `q1`, `q2`, ... */
export function freeId(calculator: Calculator, prefix: "q" | "price"): string {
  const taken = new Set(namesOf(calculator))
  let number = 1
  while (taken.has(`${prefix}${number}`)) number++
  return `${prefix}${number}`
}

/** The names of the calculator that the formula does not use, so they change nothing; none while the formula does not read. */
export function unusedNames(calculator: Calculator): Set<string> {
  try {
    const used = new Set(parseFormula(calculator.formula).names)
    return new Set(namesOf(calculator).filter((name) => !used.has(name)))
  } catch {
    return new Set()
  }
}

/** The prices of the creator and the numbers of the options that were left empty (`NaN` in the draft), by the name of the field. */
export function emptyNumbers(calculator: Calculator): Record<string, string> {
  const rates = (calculator.rates ?? []).map((rate, index) => [`rates[${index}].value`, rate.value] as const)
  const options = calculator.parameters.flatMap((parameter, index) =>
    (parameter.options ?? []).map((option, position) => [`parameters[${index}].options[${position}].value`, option.value] as const),
  )
  return Object.fromEntries([...rates, ...options].filter(([, value]) => Number.isNaN(value)).map(([field]) => [field, "Введите число."]))
}

/** A question in a line: the range of a slider, the options of a choice with their numbers. */
export function outlineOf(parameter: CalculatorParameter): string {
  if (parameter.kind === "SLIDER") return `От ${parameter.min ?? "?"} до ${parameter.max ?? "?"}${parameter.unit ? ` ${parameter.unit}` : ""}`
  return (parameter.options ?? []).map(({ label, value }) => `${label} (${Number.isNaN(value) ? "?" : value.toLocaleString("ru-RU")})`).join(", ")
}

/** Another kind of the same question: the label and the name stay, the fields of the old kind give way to those of the new one. */
export function withKind(parameter: CalculatorParameter, kind: CalculatorParameter["kind"]): CalculatorParameter {
  if (parameter.kind === kind) return parameter
  const fresh = kind === "SLIDER" ? newSlider(parameter.id) : newChoice(parameter.id)
  return { ...fresh, label: parameter.label }
}

/**
 * What the editor can tell before it asks the server: the formula does not read, or names a question or a price that is not there. The server checks
 * all the rest (and the same again), so this is only for the person to see it as they type.
 */
export function formulaProblem(calculator: Calculator): string | null {
  try {
    const { names } = parseFormula(calculator.formula)
    const known = new Set(namesOf(calculator))
    const unknown = names.filter((name) => !known.has(name))
    return unknown.length > 0 ? `В формуле есть имя, которого нет среди вопросов и цен: ${unknown.join(", ")}.` : null
  } catch (error) {
    if (!(error instanceof FormulaError)) throw error
    return error.code === "FORMULA_UNKNOWN_NAME"
      ? "В формуле есть функция, которой нет. Доступны min(…) и max(…)."
      : "Формулу не удалось прочитать: проверьте скобки, знаки и запятые."
  }
}
