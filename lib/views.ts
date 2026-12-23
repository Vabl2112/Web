import type { components } from "@/lib/api/schema"

export type ViewSubject = components["schemas"]["ViewSubject"]
export type ViewSource = components["schemas"]["ViewSource"]
export type ViewEvent = components["schemas"]["ViewEvent"]
export type ViewInput = components["schemas"]["ViewInput"]

/** The words of a source in the statistics of a master (ADR 0032). */
export const SOURCE_LABELS: Record<ViewSource, string> = {
  FEED: "Лента",
  SEARCH: "Поиск",
  CATALOG: "Каталог",
  SIMILAR: "Подборки «Похожие»",
  SHOWCASE: "Витрина",
  DIRECT: "Прямые заходы и ссылки",
}

/** The attribute that gives the links inside an element a source of their own, such as the rails of similar listings. */
export const VIEW_SOURCE_ATTRIBUTE = "data-view-source"

const SOURCES = new Set<string>(Object.keys(SOURCE_LABELS))

/** The list of masters or of listings, whole or of a category (`/listings/category/ceramics`). */
const LIST = /^\/(creators|listings)(\/category\/.+)?$/
/** The board of works, whole or of a category. */
const GALLERY = /^\/gallery(\/category\/.+)?$/

/**
 * The source of a link on the page at [pathname] with the query [search] (ADR 0032): the feed; a list with a text query is a search, a
 * list without one, the gallery and the home page are the catalog; a showcase and its listings lead further into the showcase; any
 * other page is not a way to find someone, so what is opened from it counts as direct.
 */
export function sourceOfPage(pathname: string, search: string): ViewSource {
  if (pathname === "/feed") return "FEED"
  if (LIST.test(pathname)) return new URLSearchParams(search).get("q")?.trim() ? "SEARCH" : "CATALOG"
  if (pathname === "/" || GALLERY.test(pathname)) return "CATALOG"
  if (/^\/(creators|listings)\/[^/]+$/.test(pathname)) return "SHOWCASE"
  return "DIRECT"
}

/** The source an element marks for its links, if it marks one. */
export function markedSource(value: string | null | undefined): ViewSource | null {
  return value && SOURCES.has(value) ? (value as ViewSource) : null
}

/**
 * What a tab remembers between pages: where the next page was opened from, the source each page was opened with (for «Написать» on
 * it), and what was already reported, so that scrolling back and forth does not send the same report again. The server counts a
 * person once a day anyway; this only spares requests.
 */
export class ViewMemory {
  private next: { path: string; source: ViewSource } | null = null
  private readonly arrivals = new Map<string, ViewSource>()
  private readonly sent = new Set<string>()

  /** A link to [path] was followed from [source]. */
  leave(path: string, source: ViewSource) {
    this.next = { path, source }
  }

  /** The source of the page at [path] that has just opened: where its link was, else direct (typed, reloaded, from another site). */
  arrive(path: string): ViewSource {
    const known = this.arrivals.get(path)
    const source = this.next?.path === path ? this.next.source : (known ?? "DIRECT")
    this.next = null
    this.arrivals.set(path, source)
    return source
  }

  /** The source the page at [path] was opened with, if it was. */
  arrivalOf(path: string): ViewSource | null {
    return this.arrivals.get(path) ?? null
  }

  /** Whether [input] is new to this tab; it is not new any more after this. */
  firstTime(input: ViewInput): boolean {
    const key = `${input.subject}:${input.id}:${input.event ?? "VIEW"}`
    if (this.sent.has(key)) return false
    this.sent.add(key)
    return true
  }
}
