import { type Checked, z } from "@/lib/zod"
import type { components } from "@/lib/api/schema"

type Schemas = components["schemas"]
export type FrontPage = Schemas["FrontPage"]
export type FrontPageHero = Schemas["FrontPageHero"]
export type FrontPageWhy = Schemas["FrontPageWhy"]
export type FrontPageSection = Schemas["FrontPageSection"]

/** The texts of the front page that stand in it until the administrator changes them (ADR 0046). */
export const DEFAULT_HERO: FrontPageHero = {
  badge: "Платформа для творческих людей",
  title: "Найди своего",
  highlight: "мастера",
  description: "EGG — маркетплейс, где творческие люди продают свои работы, услуги и товары ручной работы.",
  details: "Художники, керамисты, ювелиры, фотографы и другие мастера — все в одном месте.",
}

/**
 * What the first front page said about EGG; the claims that were not true of the platform (safe deals, thousands of works) are reworded.
 * Feedback needs an accepted order, or a conversation while the orders are off (ADR 0029, 0045), so its text names neither.
 */
export const DEFAULT_WHY: FrontPageWhy = {
  title: "Почему выбирают EGG",
  description: "Платформа, которая объединяет творческих людей и ценителей ручной работы",
  reasons: [
    { title: "Талантливые мастера", description: "Художники, ремесленники и мастера со всей страны в одном месте" },
    { title: "Уникальные работы", description: "Работы ручной работы: от картин до мебели и украшений" },
    { title: "Честные отзывы", description: "Отзыв может оставить только тот, кто уже имел дело с мастером" },
    { title: "Проверенные мастера", description: "Витрины проходят модерацию, а отметку «Проверен» ставит команда EGG" },
  ],
}

/** The sections that may be hidden, in the order of the page. */
export const SECTION_LABELS: [FrontPageSection, string][] = [
  ["STATS", "Числа площадки под кнопками"],
  ["WHY", "«Почему выбирают EGG»"],
  ["POPULAR", "«Популярное за неделю»"],
  ["MASTERS", "«Лучшие мастера»"],
  ["GALLERY", "«Галерея работ»"],
  ["INVITATION", "Приглашение «Присоединяйтесь к EGG»"],
]

/** The front page as it is drawn: every text in its place. */
export interface ShownFrontPage {
  hero: FrontPageHero
  why: FrontPageWhy
  hiddenSections: FrontPageSection[]
}

/** The page with the changes of the administrator; without them, or when they could not be read, the texts of the web. */
export function shownFrontPage(stored?: FrontPage): ShownFrontPage {
  return { hero: stored?.hero ?? DEFAULT_HERO, why: stored?.why ?? DEFAULT_WHY, hiddenSections: stored?.hiddenSections ?? [] }
}

// The limits of the contract: with them the first screen of a phone still holds the search, the categories and the works.
const text = (max: number) => z.string().trim().min(1, "Поле не может быть пустым.").max(max, `Не больше ${max} знаков.`)

export const frontPageSchema = z.object({
  hero: z.object({
    badge: text(60),
    title: text(40),
    highlight: text(24),
    description: text(140),
    details: z.string().trim().max(200, "Не больше 200 знаков."),
  }),
  why: z.object({
    title: text(60),
    description: text(160),
    reasons: z.array(z.object({ title: text(40), description: text(140) })).length(4),
  }),
  shown: z.object({
    STATS: z.boolean(),
    WHY: z.boolean(),
    POPULAR: z.boolean(),
    MASTERS: z.boolean(),
    GALLERY: z.boolean(),
    INVITATION: z.boolean(),
  }),
})
export type FrontPageValues = Checked<typeof frontPageSchema>

export const heroValuesOf = (hero: FrontPageHero): FrontPageValues["hero"] => ({ ...hero, details: hero.details ?? "" })

export function frontPageValuesOf(stored: FrontPage): FrontPageValues {
  const { hero, why, hiddenSections } = shownFrontPage(stored)
  const shown = Object.fromEntries(SECTION_LABELS.map(([section]) => [section, !hiddenSections.includes(section)])) as FrontPageValues["shown"]
  return { hero: heroValuesOf(hero), why, shown }
}

const heroOf = ({ details, ...hero }: FrontPageValues["hero"]): FrontPageHero => ({ ...hero, ...(details ? { details } : {}) })
const hiddenOf = (shown: FrontPageValues["shown"]) => SECTION_LABELS.map(([section]) => section).filter((section) => !shown[section])

/** What the values of the form look like on the page. */
export const pageOfValues = (values: FrontPageValues): ShownFrontPage => ({
  hero: heroOf(values.hero),
  why: values.why,
  hiddenSections: hiddenOf(values.shown),
})

const HERO_KEYS = ["badge", "title", "highlight", "description", "details"] as const
const sameHero = (a: FrontPageHero, b: FrontPageHero) => HERO_KEYS.every((key) => (a[key] ?? "") === (b[key] ?? ""))
const sameWhy = (a: FrontPageWhy, b: FrontPageWhy) =>
  a.title === b.title &&
  a.description === b.description &&
  a.reasons.every((reason, at) => reason.title === b.reasons[at]?.title && reason.description === b.reasons[at]?.description)

/** The request: a part with the texts of the web is left out, so a later change of those texts in the code reaches the page. */
export function frontPageRequest(values: FrontPageValues): FrontPage {
  const { hero, why, hiddenSections } = pageOfValues(values)
  return {
    ...(sameHero(hero, DEFAULT_HERO) ? {} : { hero }),
    ...(sameWhy(why, DEFAULT_WHY) ? {} : { why }),
    hiddenSections,
  }
}
