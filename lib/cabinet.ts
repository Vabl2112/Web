import type { components } from "@/lib/api/schema"

type Schemas = components["schemas"]
export type ShowcaseStatus = Schemas["ShowcaseStatus"]
export type ReviewStatus = Schemas["ReviewStatus"]
export type MissingRequirement = Schemas["MissingRequirement"]
export type SuspensionReason = Schemas["SuspensionReason"]
export type MyCreatorProfile = Schemas["MyCreatorProfile"]
export type MyListing = Schemas["MyListing"]
export type MyPortfolioItem = Schemas["MyPortfolioItem"]
export type CreatorProfileInput = Schemas["CreatorProfileInput"]
export type ListingInput = Schemas["ListingInput"]
export type PortfolioItemInput = Schemas["PortfolioItemInput"]

type Category = Schemas["Category"]
type CategoryRef = Schemas["CategoryRef"]

/** The category, the subcategory and the options that something of the showcase has already. */
export interface OwnCategory {
  category?: CategoryRef
  subcategory?: CategoryRef
  features?: MyListing["features"]
}

/**
 * The categories to choose from in the form of what has `own`: the administrator may have hidden its category or subcategory since
 * (ADR 0044), and it stays valid there, so it is put back at the end of its list. A hidden category comes with the options it has.
 */
export function withOwnCategory(categories: Category[], own: OwnCategory | undefined): Category[] {
  const { category, subcategory, features = [] } = own ?? {}
  if (!category || categories.length === 0) return categories
  const known = categories.some((candidate) => candidate.id === category.id)
  const hidden: Category = {
    ...category,
    children: [],
    features: features.map((feature) => ({ ...feature, kind: "MANY", listingTypes: [] })),
  }
  return (known ? categories : [...categories, hidden]).map((candidate) =>
    candidate.id !== category.id || !subcategory || candidate.children.some((child) => child.id === subcategory.id)
      ? candidate
      : { ...candidate, children: [...candidate.children, subcategory] },
  )
}

export const SHOWCASE_STATUS_LABELS: Record<ShowcaseStatus, string> = {
  DRAFT: "Черновик",
  PENDING_REVIEW: "На проверке",
  PUBLISHED: "Опубликована",
  REJECTED: "Отклонена",
  WITHDRAWN: "Снята с публикации",
}

export const REVIEW_STATUS_LABELS: Record<ReviewStatus, string> = {
  APPROVED: "Одобрено",
  PENDING: "На проверке",
  REJECTED: "Отклонено",
}

/** Where a showcase works, as the form of the profile holds it (ADR 0065): a city, the whole country or nothing chosen yet. */
export interface ShowcasePlace {
  where: "" | "CITY" | "NATIONWIDE"
  city: Schemas["City"] | null
}

export function showcasePlaceOf(profile: Pick<MyCreatorProfile, "city" | "nationwide">): ShowcasePlace {
  return { where: profile.nationwide ? "NATIONWIDE" : profile.city ? "CITY" : "", city: profile.city ?? null }
}

/** Where buyers find a listing that names no city: where its showcase is (ADR 0077). */
export function listingPlaceHint({ city, nationwide }: Pick<MyCreatorProfile, "city" | "nationwide">): string {
  if (city) return `Пусто — как у витрины: ${city.name}.`
  return nationwide ? "Пусто — по всей стране, как у витрины." : "Пусто — позицию не найдут по городу: у витрины он тоже не указан."
}

/** «В своём городе» without a city says nothing to a buyer. A form where nothing is chosen may be saved: the checklist asks for it. */
export function placeProblem({ where, city }: ShowcasePlace): string | null {
  return where === "CITY" && city === null ? "Найдите свой город и выберите его из списка." : null
}

/** What is still missing for a showcase to be sent to review, each with the page of the cabinet where it is done. */
export const MISSING_REQUIREMENTS: Record<MissingRequirement, { text: string; href: string }> = {
  DISPLAY_NAME: { text: "Укажите название витрины", href: "/cabinet/profile" },
  CATEGORY: { text: "Выберите категорию", href: "/cabinet/profile" },
  PLACE: { text: "Укажите свой город или отметьте, что работаете по всей стране", href: "/cabinet/profile" },
  LISTING_MIN_1: { text: "Добавьте хотя бы одну позицию", href: "/cabinet/listings" },
  PORTFOLIO_MIN_3: { text: "Добавьте не менее трёх работ в портфолио", href: "/cabinet/portfolio" },
}

export const SUSPENSION_LABELS: Record<SuspensionReason, string> = {
  ADMIN: "Витрина скрыта администрацией сервиса.",
  ACCOUNT_SUSPENDED: "Аккаунт приостановлен, поэтому витрина скрыта.",
}

/** Why the showcase is hidden, with the words of the administrator when there are any (ADR 0064). */
export function suspensionText(reason: SuspensionReason, note?: string): string {
  return reason === "ADMIN" && note ? `Витрина скрыта администрацией сервиса. Причина: ${note}` : SUSPENSION_LABELS[reason]
}

/** The minimum of a submission (OD-21), counted as the backend counts it for a showcase that is not out: everything but what was refused. */
export const PORTFOLIO_MINIMUM = 3

/** The part of the settings with the notifications of this browser (ADR 0070 of egg-backend), and the link that leads there. */
export const DEVICE_NOTIFICATIONS_ID = "device-notifications"
export const DEVICE_NOTIFICATIONS = `/cabinet/account#${DEVICE_NOTIFICATIONS_ID}`

/**
 * Whether the showcase has been out. Until then the menu of the cabinet leaves out the posts, the calculator and the statistics, which
 * nobody sees before a publication (ADR 0041); a showcase leaves `PUBLISHED` only for `WITHDRAWN`, and keeps its `publishedAt`.
 */
export function wasPublished(profile: Pick<MyCreatorProfile, "status" | "publishedAt">): boolean {
  return profile.status === "PUBLISHED" || profile.publishedAt !== undefined
}

/** How many of the works or the listings count for the minimum: those that were not refused. */
export function countedForMinimum(items: readonly { reviewStatus: ReviewStatus }[] | undefined): number {
  return items?.filter((item) => item.reviewStatus !== "REJECTED").length ?? 0
}

export type StepKey = "PROFILE" | "PORTFOLIO" | "LISTINGS" | "SUBMIT"

/** One step of a new showcase (ADR 0041): what it is, whether it is done, the lines under it, and where it is done. */
export interface ShowcaseStep {
  key: StepKey
  title: string
  done: boolean
  notes: string[]
  /** The page of the step and the words of its button; the last step is the submission itself and has none. */
  href?: string
  action?: string
}

/**
 * The steps from a new showcase to its review, in order. Whether a step is done comes from the checklist of the API (`missing`), so the
 * lines name exactly what is missing (AC-14); the counts of the works and the listings only say how far the person has come.
 */
export function showcaseStepsOf(
  missing: readonly MissingRequirement[],
  progress: { displayName?: string; categoryName?: string; place?: string; works: number; listings: number },
): ShowcaseStep[] {
  const lacks = (requirement: MissingRequirement) => missing.includes(requirement)
  const ofProfile = (["DISPLAY_NAME", "CATEGORY", "PLACE"] as const).filter(lacks)
  const profileDone = ofProfile.length === 0
  const worksDone = !lacks("PORTFOLIO_MIN_3")
  const listingsDone = !lacks("LISTING_MIN_1")
  const textOf = (requirement: MissingRequirement) => MISSING_REQUIREMENTS[requirement].text
  return [
    {
      key: "PROFILE",
      title: "Название, категория и город",
      done: profileDone,
      notes: profileDone
        ? [[progress.displayName, progress.categoryName, progress.place].filter(Boolean).join(" · ")].filter((note) => note !== "")
        : ofProfile.map(textOf),
      href: "/cabinet/profile",
      action: profileDone ? "Изменить профиль" : "Заполнить профиль",
    },
    {
      key: "PORTFOLIO",
      title: "Три работы в портфолио",
      done: worksDone,
      notes: worksDone ? [`Добавлено: ${progress.works}`] : [textOf("PORTFOLIO_MIN_3"), `Добавлено ${Math.min(progress.works, PORTFOLIO_MINIMUM)} из ${PORTFOLIO_MINIMUM}`],
      href: "/cabinet/portfolio",
      action: "Добавить работы",
    },
    {
      key: "LISTINGS",
      title: "Услуга или товар",
      done: listingsDone,
      notes: listingsDone ? [`Добавлено: ${progress.listings}`] : [textOf("LISTING_MIN_1")],
      href: "/cabinet/listings",
      action: "Добавить позицию",
    },
    {
      key: "SUBMIT",
      title: "Отправка на проверку",
      done: false,
      notes:
        missing.length === 0
          ? ["Всё готово: витрину можно отправить на проверку.", "Проверка обычно занимает до двух суток, после неё витрину увидят все."]
          : ["Станет доступна, когда будут готовы шаги выше."],
    },
  ]
}

/** Only a draft or a rejected showcase is sent to review; the others are already in the queue, published or withdrawn. */
export function canSubmit(status: ShowcaseStatus): boolean {
  return status === "DRAFT" || status === "REJECTED"
}

/** The API takes no price above a billion rubles. */
export const MAX_PRICE_MINOR = 100_000_000_000
export const TOO_MUCH = "Слишком большая сумма."

const PRICE_PATTERN = /^\d{1,12}([.,]\d{1,2})?$/

/** A price typed in rubles ("1500", "1 500,50") as kopecks; `undefined` for an empty field ("by agreement"), `null` for text that is not a price. */
export function minorOfRubles(text: string): number | undefined | null {
  const compact = text.replace(/\s/g, "")
  if (compact === "") return undefined
  if (!PRICE_PATTERN.test(compact)) return null
  return Math.round(Number(compact.replace(",", ".")) * 100)
}

/** The price of a listing as the text of the field: `150000` is "1500", `150050` is "1500,50", none is an empty field. */
export function rublesOfMinor(minor: number | undefined): string {
  if (minor === undefined) return ""
  const rubles = minor / 100
  return Number.isInteger(rubles) ? String(rubles) : rubles.toFixed(2).replace(".", ",")
}

/** The tags typed with commas: trimmed, without empty ones and without repeats, in the order they were typed. */
export function tagsOfText(text: string): string[] {
  const tags = new Set<string>()
  for (const part of text.split(",")) {
    const tag = part.trim()
    if (tag !== "") tags.add(tag)
  }
  return [...tags]
}

export function textOfTags(tags: string[]): string {
  return tags.join(", ")
}

/** The most photos the API takes for one listing. */
export const MAX_LISTING_PHOTOS = 10

/** How many photos a listing has and how many of them nobody sees: "3 фото, 1 на проверке". */
export function listingPhotosText(photos: readonly { reviewStatus: ReviewStatus }[]): string {
  if (photos.length === 0) return "без фото"
  const count = (status: ReviewStatus) => photos.filter((photo) => photo.reviewStatus === status).length
  const waiting = count("PENDING")
  const refused = count("REJECTED")
  return [`${photos.length} фото`, waiting > 0 ? `${waiting} на проверке` : null, refused > 0 ? `${refused} отклонено` : null].filter(Boolean).join(", ")
}

/** Where the front page sends a master: the showcase as the public sees it, or the cabinet while the public cannot see it yet. */
export function masterHomeOf(profile: { id: string; status: string; suspensionReasons: unknown[] }): string {
  return profile.status === "PUBLISHED" && profile.suspensionReasons.length === 0 ? `/creators/${profile.id}` : "/cabinet"
}
