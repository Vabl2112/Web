import type { components } from "@/lib/api/schema"

export type CreatorStatistics = components["schemas"]["CreatorStatistics"]
export type CreatorStatisticsWeek = components["schemas"]["CreatorStatisticsWeek"]
export type CreatorStatisticsTotals = components["schemas"]["CreatorStatisticsTotals"]
export type ObjectViewCount = components["schemas"]["ObjectViewCount"]
export type SearchArea = components["schemas"]["SearchArea"]
export type SearchQueryCount = components["schemas"]["SearchQueryCount"]

/** The periods a master may choose, in weeks (the API gives at most 12). */
export const WEEK_CHOICES = [4, 8, 12] as const
export const DEFAULT_WEEKS = 8
/** The period of the summary on the first page of the cabinet; the statistics page shows any other. */
export const SUMMARY_WEEKS = 4

const DAY_MS = 86_400_000
const WEEK_DAYS = 7

/** Where a query was typed, in the words of the site. */
export const SEARCH_AREA_LABELS: Record<SearchArea, string> = {
  LISTINGS: "Услуги и товары",
  CREATORS: "Мастера",
}

const dayMonth = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", timeZone: "UTC" })
const dayOf = (date: string) => new Date(`${date}T00:00:00Z`)

/** The Monday of a week, such as "7 дек.": under the bars of a chart there is no room for the whole week. */
export const weekTick = (weekStart: string): string => dayMonth.format(dayOf(weekStart))

/** The days of a week from its Monday (UTC), such as "7–13 дек." or "29 дек. – 4 янв.". */
export function weekLabel(weekStart: string): string {
  const start = dayOf(weekStart)
  const end = new Date(start.getTime() + (WEEK_DAYS - 1) * DAY_MS)
  if (start.getUTCMonth() !== end.getUTCMonth()) return `${dayMonth.format(start)} – ${dayMonth.format(end)}`
  return `${start.getUTCDate()}–${dayMonth.format(end)}`
}

/** The sums of the whole period. */
export function totalsOf(weeks: CreatorStatisticsWeek[]): CreatorStatisticsTotals {
  return weeks.reduce(
    (sum, week) => ({
      views: sum.views + week.views,
      writes: sum.writes + week.writes,
      conversations: sum.conversations + week.conversations,
      orders: sum.orders + week.orders,
      subscribers: sum.subscribers + week.subscribers,
    }),
    { views: 0, writes: 0, conversations: 0, orders: 0, subscribers: 0 },
  )
}

/** How a sum compares with the period before: "прошлый период: 30, +40%". */
export function comparisonOf(now: number, before: number): string {
  if (before === 0) return now === 0 ? "в прошлом периоде тоже 0" : "в прошлом периоде 0"
  const change = Math.round(((now - before) / before) * 100)
  if (change === 0) return `прошлый период: ${before}, без изменений`
  return `прошлый период: ${before}, ${change > 0 ? "+" : "−"}${Math.abs(change)}%`
}

/**
 * [part] as a share of [whole] in whole percent, such as "4%"; `null` when there is no whole to share, or when the part is the greater one:
 * one conversation may give several orders, and "150% of the conversations" says nothing to a master.
 */
export function shareOf(part: number, whole: number): string | null {
  if (whole <= 0 || part > whole) return null
  return `${Math.round((part / whole) * 100)}%`
}

/** The name of a part of the showcase in the table of the statistics. */
export function objectNameOf(part: ObjectViewCount): string {
  if (part.subject === "CREATOR") return "Витрина"
  if (part.subject === "LISTING") return part.removed ? "Удалённая позиция" : `Позиция: ${part.title ?? "без названия"}`
  if (part.removed) return "Удалённый пост"
  return part.title ? `Пост: ${part.title}` : "Пост с фото"
}

const MINUTES_IN_HOUR = 60
const MINUTES_IN_DAY = 24 * MINUTES_IN_HOUR

/** A time to answer in words: "меньше минуты", "35 мин", "2 ч 5 мин", "1 д 3 ч". */
export function replyTimeOf(minutes: number): string {
  if (minutes < 1) return "меньше минуты"
  if (minutes < MINUTES_IN_HOUR) return `${minutes} мин`
  if (minutes < MINUTES_IN_DAY) {
    const rest = minutes % MINUTES_IN_HOUR
    return rest > 0 ? `${Math.floor(minutes / MINUTES_IN_HOUR)} ч ${rest} мин` : `${minutes / MINUTES_IN_HOUR} ч`
  }
  const hours = Math.floor((minutes % MINUTES_IN_DAY) / MINUTES_IN_HOUR)
  const days = Math.floor(minutes / MINUTES_IN_DAY)
  return hours > 0 ? `${days} д ${hours} ч` : `${days} д`
}

/** The weeks a master may ask for: one of [WEEK_CHOICES], else the default. */
export function weeksOf(value: string | null | undefined): number {
  const asked = Number(value)
  return (WEEK_CHOICES as readonly number[]).includes(asked) ? asked : DEFAULT_WEEKS
}

/** The value of a month field ("2026-12") for the day [date] (UTC). */
export function monthValueOf(date: Date): string {
  return date.toISOString().slice(0, "yyyy-mm".length)
}

/** The day the API takes for the month of a month field: its first day ("2026-12-01"); `null` for anything else. */
export function monthParamOf(value: string): string | null {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? `${value}-01` : null
}
