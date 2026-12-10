/** The key of «Вы смотрели» in `localStorage` (ADR 0032, level 2): the ids of the listings opened last, the newest first. */
export const VIEWED_KEY = "egg.viewed"

/** How many listings the list keeps; `getListingCards` gives at most as many. */
export const VIEWED_MAX = 20

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** The list as it was stored; anything that is not a list of ids reads as an empty list, so a broken value cannot break a page. */
export function parseViewed(raw: string | null): string[] {
  if (!raw) return []
  try {
    const value: unknown = JSON.parse(raw)
    if (!Array.isArray(value)) return []
    return value.filter((id): id is string => typeof id === "string" && UUID.test(id)).slice(0, VIEWED_MAX)
  } catch {
    return []
  }
}

/** The list after the listing [id] was opened: it moves to the front, and the oldest go past [VIEWED_MAX]. */
export function withViewed(list: string[], id: string): string[] {
  return [id, ...list.filter((other) => other !== id)].slice(0, VIEWED_MAX)
}

/** The list without the listings that were [asked] about and the API no longer shows; the others stay, in their order. */
export function prunedViewed(list: string[], asked: ReadonlySet<string>, shown: ReadonlySet<string>): string[] {
  return list.filter((id) => !asked.has(id) || shown.has(id))
}
