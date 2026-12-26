import type { components } from "@/lib/api/schema"
import { feedbackCountText, pluralRu } from "@/lib/format"

type Schemas = components["schemas"]
export type InquiryMetrics = Schemas["InquiryMetrics"]
export type ShowcaseMetrics = Schemas["ShowcaseMetrics"]
export type QuickFeedbackCount = Schemas["QuickFeedbackCount"]

const PERCENT = 100

/** Spaces that do not break: a narrow column of a table keeps a month or a percent in one line. */
const inOneLine = (text: string) => text.replace(/\s/g, "\u00a0")

/** A month for the axis of a chart and the rows of a table: "окт. 2026". The API gives the first day of the month. */
export function monthLabel(periodStart: string): string {
  return inOneLine(new Intl.DateTimeFormat("ru-RU", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(periodStart)))
}

/** The share of conversations with a reply of the creator ("60 %"); a month without conversations has no rate. */
export function formatRate(rate: number | undefined): string {
  return rate === undefined ? "—" : inOneLine(`${Math.round(rate * PERCENT)} %`)
}

/** The buckets from the oldest month to the newest, whatever order the API gave them in. */
export function byMonth<T extends { periodStart: string }>(buckets: T[]): T[] {
  return [...buckets].sort((a, b) => a.periodStart.localeCompare(b.periodStart))
}

export function latestOf<T extends { periodStart: string }>(buckets: T[]): T | undefined {
  return byMonth(buckets).at(-1)
}

/** The sign of invented orders in words: how many reviews came too soon, and of how many. */
export function quickReviewsText({ quickCount, feedbackCount }: QuickFeedbackCount): string {
  return `За 90 дней ${feedbackCountText(quickCount)} ${pluralRu(quickCount, ["пришёл", "пришли", "пришли"])} меньше чем через час после запроса заказа. Всего отзывов: ${feedbackCount}.`
}
