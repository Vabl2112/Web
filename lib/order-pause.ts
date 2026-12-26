/** The pause of a master (ADR 0065): the showcase stays in the catalog and says until when it takes no orders. */

/** The longest pause the API takes. */
const LONGEST_DAYS = 366
const DAY_MS = 24 * 60 * 60_000

const dayOfMonth = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", timeZone: "UTC" })

/** «15 января»: the day is always ahead and at most a year away, so the year is never needed. */
export function pauseDay(until: string): string {
  return dayOfMonth.format(new Date(`${until}T00:00:00Z`))
}

/** «Не принимает заказы до 15 января», on the card and on the pages of the master. */
export function pauseText(until: string): string {
  return `Не принимает заказы до ${pauseDay(until)}`
}

const plusDays = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)

/** The first and the last day that may end a pause which begins on [today]. */
export function pauseLimits(today: string): { min: string; max: string } {
  return { min: plusDays(today, 1), max: plusDays(today, LONGEST_DAYS - 1) }
}

export function pauseProblem(until: string, today: string): string | null {
  if (until === "") return "Выберите день, с которого вы снова принимаете заказы."
  const { min, max } = pauseLimits(today)
  if (until < min) return "Выберите день после сегодняшнего."
  return until > max ? "Пауза может длиться не больше года." : null
}
