import type { Metadata } from "next"
import { type CatalogQuery, type Category, catalogPath, chosenCategory } from "@/lib/catalog"
import { quoted } from "@/lib/format"
import { OPEN_GRAPH } from "@/lib/site"

/** How long the text under a link in a search is at most: search engines cut a longer one. */
const MAX_SNIPPET = 160

/** The words for a search from a text of a person: one line, cut between words. */
export function snippetOf(text: string | undefined): string {
  const line = (text ?? "").replace(/\s+/g, " ").trim()
  if (line.length <= MAX_SNIPPET) return line
  const cut = line.slice(0, MAX_SNIPPET - 1)
  const space = cut.lastIndexOf(" ")
  return `${(space > MAX_SNIPPET / 2 ? cut.slice(0, space) : cut).replace(/[\s,.;:–—-]+$/, "")}…`
}

interface PageSeo {
  title: string
  description: string
  /** The one address of the page, without the query: every variant of it points there (`canonical`). */
  path: string
  /** A page that a search should not show: a filtered list, a search, a page with nothing on it. Its links are still followed. */
  index?: boolean
  /** The picture of the preview; without it the preview has the picture of the site. */
  image?: string
  type?: "website" | "profile"
}

/** The title, the description, the preview and the place in a search of a public page (ADR 0051). */
export function pageMetadata({ title, description, path, index = true, image, type = "website" }: PageSeo): Metadata {
  return {
    title: `${title} — EGG`,
    description,
    // A page that is not shown names no other page as the right one: the two would contradict each other.
    ...(index ? { alternates: { canonical: path } } : { robots: { index: false, follow: true } }),
    openGraph: { ...OPEN_GRAPH, type, title, description, url: path, ...(image ? { images: [image] } : {}) },
  }
}

export type SectionPath = "/creators" | "/listings" | "/gallery"

interface SectionTexts {
  /** The title in a search. */
  title: string
  /** The title on the page. */
  heading: string
  /** What a search shows under the title. */
  description: string
  /** The line under the title on the page: two lines of a narrow phone at most, so that nothing of it is cut (ADR 0079). */
  lead: string
}

/** The name of a section in the breadcrumbs. */
export const SECTION_NAMES: Record<SectionPath, string> = { "/creators": "Мастера", "/listings": "Услуги и товары", "/gallery": "Фотогалерея" }

const SECTION_TEXTS: Record<SectionPath, SectionTexts> = {
  "/creators": {
    title: "Мастера: витрины с работами, ценами и отзывами",
    heading: "Мастера",
    description: "Найдите мастера по работам, ценам и отзывам: посмотрите витрины и договоритесь о заказе напрямую.",
    lead: "Найдите мастера по работам, ценам и отзывам.",
  },
  "/listings": {
    title: "Услуги и товары мастеров: готовые вещи и работы на заказ",
    heading: "Услуги и товары",
    description: "Услуги, готовые вещи и работы на заказ напрямую от мастеров: с ценами, фотографиями и отзывами.",
    lead: "Услуги, готовые вещи и работы на заказ напрямую от мастеров.",
  },
  "/gallery": {
    title: "Фотогалерея: работы мастеров",
    heading: "Фотогалерея",
    description: "Найдите вдохновение среди работ мастеров. Нажмите на работу, чтобы рассмотреть её крупно и перейти на витрину автора.",
    lead: "Найдите идею среди работ мастеров и перейдите к автору.",
  },
}

const CATEGORY_TEXTS: Record<SectionPath, (name: string) => SectionTexts> = {
  "/creators": (name) => ({
    title: `${name}: мастера, работы и отзывы`,
    heading: `${name}: мастера`,
    description: `Мастера в категории ${quoted(name)}: посмотрите работы, цены и отзывы на витринах и договоритесь напрямую.`,
    lead: SECTION_TEXTS["/creators"].lead,
  }),
  "/listings": (name) => ({
    title: `${name}: услуги, готовые вещи и работы на заказ`,
    heading: `${name}: услуги и товары`,
    description: `Услуги, готовые вещи и работы на заказ в категории ${quoted(name)} напрямую от мастеров: с ценами, фотографиями и отзывами.`,
    lead: SECTION_TEXTS["/listings"].lead,
  }),
  "/gallery": (name) => ({
    title: `${name}: фото работ мастеров`,
    heading: `${name}: фото работ`,
    description: `Фотографии работ в категории ${quoted(name)}. Нажмите на работу, чтобы рассмотреть её крупно и перейти на витрину автора.`,
    lead: SECTION_TEXTS["/gallery"].lead,
  }),
}

/** A subcategory inside a phrase starts with a small letter, unless its name is written in capitals («3D», «UV»). */
function insidePhrase(name: string): string {
  return /^\p{Lu}\p{Ll}/u.test(name) ? name[0].toLowerCase() + name.slice(1) : name
}

/** The texts of a page of a section: of the section itself, or of the category and the subcategory its address names. */
export function sectionTexts(section: SectionPath, categories: Category[], query: CatalogQuery): SectionTexts {
  const { category, subcategory } = chosenCategory(categories, query)
  if (category === undefined) return SECTION_TEXTS[section]
  return CATEGORY_TEXTS[section](subcategory ? `${category.name}, ${insidePhrase(subcategory.name)}` : category.name)
}

/** The filters that make a part of a list. There are endlessly many such parts, so a search shows the whole list instead (ADR 0051). */
const NARROWING = ["type", "cityId", "q", "priceMin", "priceMax", "inStock", "verified", "options"] as const

interface SectionPage {
  categories: Category[]
  query: CatalogQuery
  cursor?: string
  /** Nothing is on the page: a category without anybody in it yet has nothing to say in a search. */
  empty: boolean
}

/** Whether a search may show this page of a section: the section, a category or a subcategory as a whole, from its start. */
export function isIndexable({ query, cursor, empty }: Omit<SectionPage, "categories">): boolean {
  if (cursor !== undefined || NARROWING.some((key) => query[key] !== undefined)) return false
  // A category that is known only by its id is hidden now: it stays reachable by the old link, not in a search.
  if ([query.category, query.subcategory].some((key) => key !== undefined && !key.slug)) return false
  return !(empty && query.category !== undefined)
}

/** The metadata of a page of a section; the order and the look of a list are the same page, so they share its address. */
export function sectionMetadata(section: SectionPath, page: SectionPage): Metadata {
  const { title, description } = sectionTexts(section, page.categories, page.query)
  return pageMetadata({ title, description, path: catalogPath(section, page.query), index: isIndexable(page) })
}

/** A step of the way to a page: a name, and the address unless it is the page itself. */
export interface Crumb {
  name: string
  href?: string
}

/** The way to a page of a category: the section, the category and the subcategory. The section itself needs none. */
export function sectionCrumbs(section: SectionPath, categories: Category[], query: CatalogQuery): Crumb[] {
  const { category, subcategory } = chosenCategory(categories, query)
  if (category === undefined) return []
  return [
    { name: SECTION_NAMES[section], href: section },
    { name: category.name, href: subcategory ? catalogPath(section, { category }) : undefined },
    ...(subcategory ? [{ name: subcategory.name }] : []),
  ]
}
