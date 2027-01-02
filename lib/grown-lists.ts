import type { Page } from "@/lib/api/answers"
import { FEED_KEY_PREFIX } from "@/lib/feed"

/**
 * What «Показать ещё» has added to the lists of this tab (ADR 0062). A person who opens a card from the third page and comes back finds the
 * three pages and the place, not the first page. Only «Назад» and «Вперёд» take a list from here: a link opens it from the start.
 */
interface Grown {
  /** The first page the list grew from: another first page is another list, and what was added to the old one does not fit it. */
  first: string
  items: unknown[]
  cursor: string | null
}

/** The lists a person can still go back to; the oldest one gives way. */
export const MOST_LISTS = 20

const grown = new Map<string, Grown>()
/** The first pages the browser read itself; the other lists get theirs from the server, with the page. */
const firstPages = new Map<string, Page<unknown>>()
let returning = false
/** The pages whose lists were opened further. The feed is not among them: it grows by itself as the person reads. */
const grownPages = new Set<string>()

const here = () => `${window.location.pathname}${window.location.search}`

/** Whether the person has opened a list of this page further: loaded anew, it would begin from its first page. */
export const hasGrownHere = () => grownPages.has(here())

/** The router opens a page: `traverse` is «Назад» or «Вперёд», anything else is a new look at it. */
export function pageOpened(how: "push" | "replace" | "traverse") {
  returning = how === "traverse"
}

const markOf = (first: Page<unknown>) => JSON.stringify(first)

function put<V>(lists: Map<string, V>, key: string, value: V) {
  lists.delete(key)
  lists.set(key, value)
  const oldest = lists.keys().next().value
  if (lists.size > MOST_LISTS && oldest !== undefined) lists.delete(oldest)
}

export function keepGrown<T>(key: string, first: Page<T>, items: T[], cursor: string | null) {
  put(grown, key, { first: markOf(first), items, cursor })
  if (!key.startsWith(FEED_KEY_PREFIX)) grownPages.add(here())
}

export const keepFirstPage = (key: string, page: Page<unknown>) => put(firstPages, key, page)

/** The first page of the list the person has come back to. */
export const firstPageOf = <P extends Page<unknown>>(key: string) => (returning ? (firstPages.get(key) as P | undefined) : undefined)

/** The list as the person left it, when they have come back to it. */
export function grownList<T>(key: string, first: Page<T>): { items: T[]; cursor: string | null } | undefined {
  const kept = returning ? grown.get(key) : undefined
  return kept?.first === markOf(first) ? { items: kept.items as T[], cursor: kept.cursor } : undefined
}

/**
 * Forgets the lists whose keys start with [prefix], all of them without it: whoever signs in next in this tab never sees the lists of the
 * last person, and the feed is another one after following somebody.
 */
export function forgetGrownLists(prefix = "") {
  for (const lists of [grown, firstPages]) {
    for (const key of [...lists.keys()]) if (key.startsWith(prefix)) lists.delete(key)
  }
}
