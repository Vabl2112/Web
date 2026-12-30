/** The days a buyer wishes a thing for and a master promises it by: orders, requests of the board and the answers to them (ADR 0080). */

/** A later day is a slip of the finger: "2062" for "2026". The API refuses it too (`TOO_FAR`). */
const LONGEST_YEARS = 5

/** Today in UTC, as the API counts days. */
export const todayText = (now = new Date()) => now.toISOString().slice(0, 10)

/** The first and the last day the field of a date offers, as its `min` and `max`. */
export function agreedDayLimits(today = todayText()): { min: string; max: string } {
  const sameDay = `${Number(today.slice(0, 4)) + LONGEST_YEARS}${today.slice(4)}`
  return { min: today, max: sameDay.replace("-02-29", "-02-28") }
}

/** What is wrong with a day of a form; an empty field is no day at all. */
export function agreedDayProblem(day: string, today = todayText()): string | undefined {
  if (day === "") return undefined
  const { min, max } = agreedDayLimits(today)
  if (day < min) return "Эта дата уже прошла. Выберите сегодняшнюю или более позднюю."
  // A year of five digits sorts before one of four as a text.
  return day.length > max.length || day > max ? `Проверьте год: дата не может быть позже чем через ${LONGEST_YEARS} лет.` : undefined
}
