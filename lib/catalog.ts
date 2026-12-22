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

/** What the catalog pages filter by; every value comes from the address of the page, so each filter is a link and works without scripts. */
export interface CatalogQuery {
  categoryId?: string
  subcategoryId?: string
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

/** The filters from the query of a page. A value that is not valid is dropped, so a hand-made address never reaches the API as an error. */
export function parseCatalogQuery(params: Record<string, string | string[] | undefined>): CatalogQuery {
  const query: CatalogQuery = {}
  const categoryId = idOf(firstOf(params.categoryId))
  if (categoryId !== undefined) query.categoryId = categoryId
  const subcategoryId = categoryId === undefined ? undefined : idOf(firstOf(params.subcategoryId))
  if (subcategoryId !== undefined) query.subcategoryId = subcategoryId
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
  const options = categoryId === undefined ? [] : optionsOf(params.option)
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

const HREF_KEYS_BEFORE_OPTIONS = ["categoryId", "subcategoryId", "type", "cityId", "cityName", "q", "priceMin", "priceMax", "inStock", "verified"] as const
const HREF_KEYS_AFTER_OPTIONS = ["sort", "view"] as const

/** The address of a catalog page with the given filters; absent and empty ones are left out, so the same filters make the same address. */
export function catalogHref(path: string, query: CatalogQuery): string {
  const search = new URLSearchParams()
  const put = (key: string, value: string | number | boolean | undefined) => {
    if (value !== undefined && value !== "") search.append(key, String(value))
  }
  HREF_KEYS_BEFORE_OPTIONS.forEach((key) => put(key, query[key]))
  query.options?.forEach((option) => put("option", option))
  HREF_KEYS_AFTER_OPTIONS.forEach((key) => put(key, query[key]))
  const text = search.toString()
  return text === "" ? path : `${path}?${text}`
}

/** The query of `GET /v1/listings` for the filters of the address: the page on the server and "Показать ещё" in the browser ask the same. */
export function listingsApiQuery(query: CatalogQuery) {
  return {
    categoryId: query.categoryId,
    subcategoryId: query.subcategoryId,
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
  return (["categoryId", "subcategoryId", "type", "cityId", "sort"] as const).filter((key) => query[key] !== undefined).length
}

/**
 * The categories to choose from, with the one of the address first when it is not among them: an old link may hold a category that an
 * administrator has hidden since (ADR 0044). The list is filtered by it, so the filters have to show it and let it be taken off.
 */
export function withLinkedCategory(categories: Category[], categoryId: string | undefined): Category[] {
  if (categoryId === undefined || categories.some((category) => category.id === categoryId)) return categories
  return [{ id: categoryId, slug: "", name: "Категория из ссылки", children: [], features: [] }, ...categories]
}
