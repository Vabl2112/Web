import type { CatalogQuery } from "@/lib/catalog"
import { quoted } from "@/lib/format"

/** The search of everything at once (ADR 0061); the lists keep a search of their own. */
export const SEARCH_PATH = "/search"

/** How the common search is named: in its field, and for a screen reader. */
export const SEARCH_HINT = "Мастер, услуга или вещь"

/** The place of a search in words: «в городе Казань», «в этой категории», both or none. */
function whereText({ cityId, cityName, category }: CatalogQuery): string {
  return [cityId ? `в городе ${cityName ?? "из фильтра"}` : "", category ? "в этой категории" : ""].filter(Boolean).join(" ")
}

const sentence = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}.`

/** Why a list of masters is empty, in the words of what was asked: «другой запрос» helps nobody who asked for a city or a category. */
export function noMastersText(query: CatalogQuery): string {
  const where = whereText(query)
  if (query.q) return sentence(["по запросу", quoted(query.q), where, "мастеров не нашлось"].filter(Boolean).join(" "))
  return sentence([where, where ? "пока нет мастеров" : "мастеров пока нет"].filter(Boolean).join(" "))
}

/** The same for the services and goods; the other filters of the list (the price, the type) are named together. */
export function noListingsText(query: CatalogQuery): string {
  const where = whereText(query)
  const narrowed = [query.type, query.subcategory, query.priceMin, query.priceMax, query.inStock, query.verified].some((value) => value !== undefined) || (query.options?.length ?? 0) > 0
  if (query.q) return sentence(["по запросу", quoted(query.q), where, "ничего не нашлось"].filter(Boolean).join(" "))
  if (narrowed) return sentence([where, "с такими фильтрами ничего нет"].filter(Boolean).join(" "))
  return sentence([where, where ? "пока нет услуг и товаров" : "услуг и товаров пока нет"].filter(Boolean).join(" "))
}
