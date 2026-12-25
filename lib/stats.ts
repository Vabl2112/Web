import type { CatalogStats } from "@/lib/catalog"
import { formatAverage, pluralRu } from "@/lib/format"

/** One of the big numbers under the opening block of the landing: the number as written and what it counts. */
export interface StatItem {
  value: string
  label: string
}

/** From how many masters on the numbers speak for the platform; below that they stand in a quiet line (ADR 0061). */
export const MANY_MASTERS = 50

/** Whether the numbers are still too small to be the headline of the front page. */
export function isModest(stats: Pick<CatalogStats, "creators">): boolean {
  return stats.creators < MANY_MASTERS
}

/** A whole number with the Russian grouping of thousands (`12 345`), the space a plain one so that it reads and compares the same. */
export function formatCount(count: number): string {
  return count.toLocaleString("ru-RU").replace(/\s/g, " ")
}

/**
 * The numbers of the first front page, made of the real ones (ADR 0024): masters, works in the gallery, services and goods (instead of
 * "happy clients", which nobody measures) and the average rating. A count of nothing and a rating without feedback are left out.
 */
export function statItemsOf(stats: CatalogStats): StatItem[] {
  const counts: [number, readonly [string, string, string]][] = [
    [stats.creators, ["Мастер", "Мастера", "Мастеров"]],
    [stats.works, ["Работа в галерее", "Работы в галерее", "Работ в галерее"]],
    // "654 услуги и товара" does not read; a position of the catalog (позиция) agrees with every number, as the works of the gallery do.
    [stats.listings, ["Позиция в каталоге", "Позиции в каталоге", "Позиций в каталоге"]],
  ]
  const items = counts.filter(([count]) => count > 0).map(([count, forms]) => ({ value: formatCount(count), label: pluralRu(count, forms) }))
  if (stats.averageRating !== undefined && stats.feedbackCount > 0) {
    items.push({ value: formatAverage(stats.averageRating), label: "Средний рейтинг" })
  }
  return items
}
