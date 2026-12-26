import type { components } from "@/lib/api/schema"
import { firstOf } from "@/lib/search-params"

type Schemas = components["schemas"]
export type ListingType = Schemas["ListingType"]
export type Category = Schemas["Category"]
export type City = Schemas["City"]
export type CreatorSummary = Schemas["CreatorSummary"]
export type CreatorProfile = Schemas["CreatorProfile"]
export type ListingSummary = Schemas["ListingSummary"]
export type Listing = Schemas["Listing"]
export type PortfolioItem = Schemas["PortfolioItem"]
export type GalleryItem = Schemas["GalleryItem"]
export type Rating = Schemas["Rating"]
export type Feedback = Schemas["Feedback"]
export type FeedbackReply = Schemas["FeedbackReply"]
export type MyFeedback = Schemas["MyFeedback"]
export type CreatorSort = Schemas["CreatorSort"]
export type CatalogStats = Schemas["CatalogStats"]
export type RelaxedFilter = Schemas["RelaxedFilter"]

export const LISTING_TYPES: readonly ListingType[] = ["SERVICE", "READY_PRODUCT", "MADE_TO_ORDER"]

export const LISTING_TYPE_LABELS: Record<ListingType, string> = {
  SERVICE: "Услуга",
  READY_PRODUCT: "Готовый товар",
  MADE_TO_ORDER: "На заказ",
}

/**
 * A category or a subcategory of an address. The `slug` is the name the server keeps for it whatever its title becomes (ADR 0044) and makes
 * the address readable; it is absent for a category known only by its id: one of an old link, or one that is hidden now.
 */
export interface CategoryKey {
  id: string
  slug?: string
}

/** What the catalog pages filter by; every value comes from the address of the page, so each filter is a link and works without scripts. */
export interface CatalogQuery {
  category?: CategoryKey
  subcategory?: CategoryKey
  type?: ListingType
  cityId?: string
  /** The name of the chosen city, only to show it in the chip of the filter (the API filters by `cityId`). */
  cityName?: string
  q?: string
  /**
   * The order: absent is the default, the best matches first while there is a search (ADR 0039) and the newest first otherwise; `NEWEST`
   * asks the newest first during a search. The masters know `RATING`, the services and goods the prices too (ADR 0022).
   */
  sort?: CatalogSort
  /** How the services and goods are shown: absent is the grid of cards, `list` one row per listing (the toggle of the first web). */
  view?: "list"
  /** The bounds of the starting price of services and goods, in whole roubles (the API takes kopecks). */
  priceMin?: number
  priceMax?: number
  /** Only ready products in stock. */
  inStock?: true
  /** Only listings of masters with the mark "Проверен". */
  verified?: true
  /**
   * The chosen options of the features of the chosen category (ADR 0023), sorted so that the same choice makes the same address; options of
   * one feature are joined by "or", features by "and" (the API groups them). They only mean something with a category.
   */
  options?: string[]
}

export type CategoryFeature = Schemas["CategoryFeature"]
export type ListingFacets = Schemas["ListingFacets"]

/** The most options an address carries, as the API takes. */
const MAX_OPTIONS = 40

export type CatalogSort = "NEWEST" | "RATING" | "PRICE_ASC" | "PRICE_DESC"
const SORTS: readonly CatalogSort[] = ["NEWEST", "RATING", "PRICE_ASC", "PRICE_DESC"]
/** The order a list is shown in: the one of the address or the default, the best matches of a search first (ADR 0039). */
export type CatalogOrder = CatalogSort | "RELEVANCE"
/** The highest bound of a price in the address: a billion roubles, far above any price and inside the kopecks of an `int64`. */
const MAX_PRICE_RUBLES = 1_000_000_000

/** A price bound from the address: whole roubles, digits only. */
function priceOf(value: string | undefined): number | undefined {
  if (value === undefined || !/^\d{1,10}$/.test(value)) return undefined
  const rubles = Number(value)
  return rubles <= MAX_PRICE_RUBLES ? rubles : undefined
}

/** The order of services and goods: the one of the address, else the best matches while searching (ADR 0039), else the newest. */
export function listingOrderOf(query: CatalogQuery): CatalogOrder {
  return query.sort ?? (query.q ? "RELEVANCE" : "NEWEST")
}

/** The order of the list of masters: only the rating and the newest are theirs, a price order of the address of goods is the default. */
export function creatorOrderOf(query: CatalogQuery): CreatorSort {
  if (query.sort === "RATING" || query.sort === "NEWEST") return query.sort
  return query.q ? "RELEVANCE" : "NEWEST"
}

/** The `sort` of `GET /v1/creators`; the newest first is the default of the API and is not sent. */
export function creatorSortOf(query: CatalogQuery): CreatorSort | undefined {
  const order = creatorOrderOf(query)
  return order === "NEWEST" ? undefined : order
}

const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_SEARCH_LENGTH = 100
const MAX_CITY_NAME_LENGTH = 120

function idOf(value: string | undefined): string | undefined {
  return value !== undefined && ID_PATTERN.test(value) ? value : undefined
}

function keyOf(value: string | string[] | undefined): CategoryKey | undefined {
  const id = idOf(firstOf(value))
  return id === undefined ? undefined : { id }
}

/**
 * The filters from the query of a page. A value that is not valid is dropped, so a hand-made address never reaches the API as an error.
 * The category stands in the path of the address (`path`), or in the query of an old link.
 */
export function parseCatalogQuery(params: Record<string, string | string[] | undefined>, path: Pick<CatalogQuery, "category" | "subcategory"> = {}): CatalogQuery {
  const query: CatalogQuery = {}
  const category = path.category ?? keyOf(params.categoryId)
  if (category !== undefined) query.category = category
  const subcategory = category === undefined ? undefined : (path.subcategory ?? keyOf(params.subcategoryId))
  if (subcategory !== undefined) query.subcategory = subcategory
  const type = LISTING_TYPES.find((candidate) => candidate === firstOf(params.type))
  if (type !== undefined) query.type = type
  const cityId = idOf(firstOf(params.cityId))
  if (cityId !== undefined) {
    query.cityId = cityId
    const cityName = firstOf(params.cityName)?.trim().slice(0, MAX_CITY_NAME_LENGTH)
    if (cityName) query.cityName = cityName
  }
  const q = firstOf(params.q)?.trim().slice(0, MAX_SEARCH_LENGTH)
  if (q) query.q = q
  const sort = SORTS.find((candidate) => candidate === firstOf(params.sort))
  // The newest first is the default without a search, so then it is no order: one address per list.
  if (sort !== undefined && (sort !== "NEWEST" || query.q !== undefined)) query.sort = sort
  if (firstOf(params.view) === "list") query.view = "list"
  const priceMin = priceOf(firstOf(params.priceMin))
  if (priceMin !== undefined) query.priceMin = priceMin
  const priceMax = priceOf(firstOf(params.priceMax))
  // A range turned upside down is no range: the API would refuse it, so the upper bound is dropped.
  if (priceMax !== undefined && (priceMin === undefined || priceMax >= priceMin)) query.priceMax = priceMax
  if (firstOf(params.inStock) === "true") query.inStock = true
  if (firstOf(params.verified) === "true") query.verified = true
  const options = category === undefined ? [] : optionsOf(params.option)
  if (options.length > 0) query.options = options
  return query
}

/** The options of the address: ids only, each once, sorted, at most as many as the API takes. */
function optionsOf(value: string | string[] | undefined): string[] {
  const values = value === undefined ? [] : Array.isArray(value) ? value : [value]
  return [...new Set(values.map(idOf).filter((id): id is string => id !== undefined))].sort().slice(0, MAX_OPTIONS)
}

/** The filters with the option [id] chosen or, when it is chosen, taken off. */
export function toggleOption(query: CatalogQuery, id: string): CatalogQuery {
  const chosen = query.options ?? []
  const options = chosen.includes(id) ? chosen.filter((option) => option !== id) : [...chosen, id].sort()
  return { ...query, options: options.length > 0 ? options : undefined }
}

/** The sections with a page for every category (ADR 0051), and how deep: masters have no subcategory. */
const CATEGORY_DEPTH: Record<string, 1 | 2> = { "/creators": 1, "/listings": 2, "/gallery": 2 }

/** The path of a page of the catalog: the section, or its page for the category (`/listings/category/ceramics/tableware`). */
export function catalogPath(section: string, { category, subcategory }: Pick<CatalogQuery, "category" | "subcategory">): string {
  const depth = CATEGORY_DEPTH[section]
  if (depth === undefined || !category?.slug) return section
  const path = `${section}/category/${category.slug}`
  return depth === 2 && subcategory?.slug ? `${path}/${subcategory.slug}` : path
}

const HREF_KEYS_BEFORE_OPTIONS = ["type", "cityId", "cityName", "q", "priceMin", "priceMax", "inStock", "verified"] as const
const HREF_KEYS_AFTER_OPTIONS = ["sort", "view"] as const

/** The filters that the path of [section] does not say, as the query of the address; absent and empty ones are left out. */
export function catalogSearch(section: string, query: CatalogQuery): URLSearchParams {
  const search = new URLSearchParams()
  const put = (key: string, value: string | number | boolean | undefined) => {
    if (value !== undefined && value !== "") search.append(key, String(value))
  }
  // A category without a slug has no page of its own: it stays an id in the query, as in the old links.
  const depth = CATEGORY_DEPTH[section] ?? 0
  const hasPage = depth > 0 && Boolean(query.category?.slug)
  if (!hasPage) put("categoryId", query.category?.id)
  if (depth !== 1 && !(hasPage && query.subcategory?.slug)) put("subcategoryId", query.subcategory?.id)
  HREF_KEYS_BEFORE_OPTIONS.forEach((key) => put(key, query[key]))
  query.options?.forEach((option) => put("option", option))
  HREF_KEYS_AFTER_OPTIONS.forEach((key) => put(key, query[key]))
  return search
}

/** The address of a catalog page with the given filters; the same filters always make the same address. */
export function catalogHref(section: string, query: CatalogQuery): string {
  const text = catalogSearch(section, query).toString()
  const path = catalogPath(section, query)
  return text === "" ? path : `${path}?${text}`
}

/** The address of the page a person is on for another city, or for all of them: the rest of the address stays, the list starts over. */
export function withCity(pathname: string, search: string, city: Pick<City, "id" | "name"> | null): string {
  const params = new URLSearchParams(search)
  params.delete("cursor")
  params.delete("cityId")
  params.delete("cityName")
  if (city) {
    params.set("cityId", city.id)
    params.set("cityName", city.name)
  }
  const text = params.toString()
  return text === "" ? pathname : `${pathname}?${text}`
}

/** The address of the rest of a list from [cursor] on, for the link «Показать ещё»; nothing at the end of the list. */
export function continuedHref(section: string, query: CatalogQuery, cursor: string | null): string | undefined {
  if (cursor === null) return undefined
  const search = catalogSearch(section, query)
  search.set("cursor", cursor)
  return `${catalogPath(section, query)}?${search.toString()}`
}

/** The query of `GET /v1/creators` for the filters of the address: the page on the server and "Показать ещё" in the browser ask the same. */
export function creatorsApiQuery(query: CatalogQuery) {
  return { categoryId: query.category?.id, cityId: query.cityId, q: query.q, sort: creatorSortOf(query) }
}

/** The query of `GET /v1/gallery` for the filters of the address. */
export function galleryApiQuery(query: CatalogQuery) {
  return { categoryId: query.category?.id, subcategoryId: query.subcategory?.id }
}

/** The query of `GET /v1/listings` for the filters of the address: the page on the server and "Показать ещё" in the browser ask the same. */
export function listingsApiQuery(query: CatalogQuery) {
  return {
    categoryId: query.category?.id,
    subcategoryId: query.subcategory?.id,
    type: query.type ? [query.type] : undefined,
    cityId: query.cityId,
    q: query.q,
    priceMin: query.priceMin === undefined ? undefined : query.priceMin * 100,
    priceMax: query.priceMax === undefined ? undefined : query.priceMax * 100,
    inStock: query.inStock,
    verified: query.verified,
    option: query.options,
    sort: listingSortOf(query),
  }
}

/** The `sort` of `GET /v1/listings`; the newest first is the default of the API and is not sent. */
function listingSortOf(query: CatalogQuery) {
  const order = listingOrderOf(query)
  return order === "NEWEST" ? undefined : order
}

/** The query of `GET /v1/listings/facets`: the same filters without the order (ADR 0023). */
export function facetsApiQuery(query: CatalogQuery) {
  return { ...listingsApiQuery(query), sort: undefined }
}

/** The query of `GET /v1/listings/closest`: the filters of the list without the order; the server drops them step by step (ADR 0032). */
export function closestApiQuery(query: CatalogQuery) {
  return { ...listingsApiQuery(query), sort: undefined }
}

/** How a dropped group of filters is named after «без учёта» under the closest listings (ADR 0032). */
export const RELAXED_FILTER_LABELS: Record<RelaxedFilter, string> = {
  OPTIONS: "характеристик",
  PRICE: "цены",
  IN_STOCK: "наличия",
  VERIFIED: "проверки мастера",
  CITY: "города",
  SUBCATEGORY: "подкатегории",
  QUERY: "запроса",
}

/** The filters the closest listings do not keep, as words: «цены», «цены и города», «характеристик, цены и города». */
export function droppedText(dropped: readonly RelaxedFilter[]): string {
  const names = dropped.map((filter) => RELAXED_FILTER_LABELS[filter])
  if (names.length < 2) return names[0] ?? ""
  return `${names.slice(0, -1).join(", ")} и ${names[names.length - 1]}`
}

/** How many of the filters that sit in the panel "Фильтры" of a phone are set (the search box stays outside it, so it is not counted). */
export function filterCount(query: CatalogQuery): number {
  return (["category", "subcategory", "type", "cityId", "sort"] as const).filter((key) => query[key] !== undefined).length
}

/** Where a master works, in a few words (ADR 0065): the city, «по всей стране», or nothing for a showcase that has told neither. */
export function placeOf(creator: { city?: Pick<City, "name">; nationwide?: boolean }): string | undefined {
  return creator.city?.name ?? (creator.nationwide ? "по всей стране" : undefined)
}

/** The category of the address among the [categories] to choose from, and its subcategory; nothing when it is not among them. */
export function chosenCategory(categories: Category[], query: CatalogQuery) {
  const category = categories.find((candidate) => candidate.id === query.category?.id)
  return { category, subcategory: category?.children.find((candidate) => candidate.id === query.subcategory?.id) }
}

/** The category (and the subcategory) that the slugs of an address name, or nothing when there is none: such an address leads nowhere. */
export function categoryOfPath(categories: Category[], [slug, childSlug, ...more]: string[]): Pick<CatalogQuery, "category" | "subcategory"> | null {
  const category = categories.find((candidate) => candidate.slug === slug)
  if (category === undefined || more.length > 0) return null
  if (childSlug === undefined) return { category: linkOf(category) }
  const subcategory = category.children.find((candidate) => candidate.slug === childSlug)
  return subcategory === undefined ? null : { category: linkOf(category), subcategory: linkOf(subcategory) }
}

const linkOf = ({ id, slug }: { id: string; slug: string }): CategoryKey => ({ id, slug })

/**
 * The category of a card or of an address as links write it: with its slug while the category is offered. One that an administrator has
 * hidden (ADR 0044) stays on the cards but has no page of its own any more, so a link to it keeps the id.
 */
export function linkedCategory(categories: Category[], { category, subcategory }: Pick<CatalogQuery, "category" | "subcategory">): Pick<CatalogQuery, "category" | "subcategory"> {
  if (category === undefined) return {}
  const offered = categories.find((candidate) => candidate.id === category.id)
  const child = offered?.children.find((candidate) => candidate.id === subcategory?.id)
  return {
    category: offered ? linkOf(offered) : { id: category.id },
    ...(subcategory ? { subcategory: child ? linkOf(child) : { id: subcategory.id } } : {}),
  }
}

/**
 * The categories to choose from, with the one of the address first when it is not among them: an old link may hold a category that an
 * administrator has hidden since (ADR 0044). The list is filtered by it, so the filters have to show it and let it be taken off.
 */
export function withLinkedCategory(categories: Category[], linked: CategoryKey | undefined): Category[] {
  if (linked === undefined || categories.some((category) => category.id === linked.id)) return categories
  return [{ id: linked.id, slug: "", name: "Категория из ссылки", children: [], features: [] }, ...categories]
}
