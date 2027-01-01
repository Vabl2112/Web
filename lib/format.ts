/**
 * The words of a person between «…». The same marks inside them become „…“, as «Кружка „Утро“»: names of studios and of works often have
 * quotes of their own, and «Кружка «Утро»» reads as a mistake (ADR 0078).
 */
export function quoted(words: string): string {
  return `«${words.replace(/«/g, "„").replace(/»/g, "“")}»`
}

/** What is shown instead of a price when the creator has not named one (OD-20). */
export const BY_AGREEMENT = "По договорённости"

/**
 * A price from the minor units of the contract (kopecks): `150000` is `1 500 ₽`, `150050` is `1 500,50 ₽`. A missing price means
 * "by agreement". The currency is the ISO 4217 code of the contract, rubles by default.
 */
export function formatPrice(priceMinor: number | null | undefined, currency = "RUB"): string {
  if (priceMinor === null || priceMinor === undefined) return BY_AGREEMENT
  const amount = priceMinor / 100
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency,
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

/** The price a listing starts from (`priceFromMinor` is a lower bound): `от 1 500 ₽`, or "by agreement". */
export function formatPriceFrom(priceFromMinor: number | null | undefined, currency = "RUB"): string {
  return priceFromMinor === null || priceFromMinor === undefined ? BY_AGREEMENT : `от ${formatPrice(priceFromMinor, currency)}`
}

/**
 * The price of a listing as a buyer reads it (ADR 0037): a ready product is sold at its price, `1 500 ₽`; a service and a work made to
 * order start from it, `от 1 500 ₽`; no price is "by agreement".
 */
export function formatListingPrice(listing: { type: string; priceFromMinor?: number | null; currency?: string }): string {
  return listing.type === "READY_PRODUCT" ? formatPrice(listing.priceFromMinor, listing.currency) : formatPriceFrom(listing.priceFromMinor, listing.currency)
}

/** The price at which an order of a ready product goes to work without a second word of the buyer (ADR 0063); nothing for other listings. */
export function readyPriceOf(listing: { type: string; priceFromMinor?: number | null }): number | undefined {
  return listing.type === "READY_PRODUCT" ? (listing.priceFromMinor ?? undefined) : undefined
}

/** The Russian form of a noun for a number: `forms` are for 1, 2, and 5 (`1 год`, `2 года`, `5 лет`). */
export function pluralRu(count: number, forms: readonly [string, string, string]): string {
  const lastTwo = Math.abs(count) % 100
  const last = lastTwo % 10
  if (lastTwo >= 11 && lastTwo <= 14) return forms[2]
  if (last === 1) return forms[0]
  return last >= 2 && last <= 4 ? forms[1] : forms[2]
}

/** A whole number with the Russian grouping of thousands (`12 345`), the space a plain one so that it reads and compares the same. */
export function formatCount(count: number): string {
  return count.toLocaleString("ru-RU").replace(/\s/g, " ")
}

export const feedbackCountText = (count: number) => `${formatCount(count)} ${pluralRu(count, ["отзыв", "отзыва", "отзывов"])}`
export const worksCountText = (count: number) => `${formatCount(count)} ${pluralRu(count, ["работа", "работы", "работ"])}`
export const listingCountText = (count: number) => `${formatCount(count)} ${pluralRu(count, ["позиция", "позиции", "позиций"])}`

/** One time zone for the days on the public pages: the server and the browser both write them and have to write the same day. */
export const SITE_TIME_ZONE = "Europe/Moscow"

const siteYearFormat = new Intl.DateTimeFormat("en-CA", { year: "numeric", timeZone: SITE_TIME_ZONE })

/** The year it is on the site. On New Year's Eve a server in UTC is three hours behind the browsers, and React refuses two answers. */
export const siteYear = (now: Date = new Date()): number => Number(siteYearFormat.format(now))

const siteDayFormat = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: SITE_TIME_ZONE })

/** Today as «2027-01-31», from midnight in Moscow: the API counts the days people agree on alike (ADR 0085). */
export const siteDay = (now: Date = new Date()): string => siteDayFormat.format(now)

const DAY_MS = 86_400_000
const DAYS_WITHOUT_YEAR = 300

/** Whether «3 марта» alone could be taken for the one of another year. */
export const needsYear = (date: Date, now: Date = new Date()): boolean => Math.abs(now.getTime() - date.getTime()) > DAYS_WITHOUT_YEAR * DAY_MS

/** The years of experience from the year the creator started; a year in the future (a clock that is off) is no years. */
export function experienceYears(sinceYear: number, now: Date = new Date()): number {
  return Math.max(0, siteYear(now) - sinceYear)
}

/** "Опыт 8 лет"; less than a year is "Опыт меньше года". */
export function experienceText(sinceYear: number, now: Date = new Date()): string {
  const years = experienceYears(sinceYear, now)
  return years === 0 ? "Опыт меньше года" : `Опыт ${years} ${pluralRu(years, ["год", "года", "лет"])}`
}

/** The average of the stars as people write it in Russian: one decimal place with a comma. */
export function formatAverage(average: number): string {
  return average.toLocaleString("ru-RU", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}
