"use client"

import { useEffect } from "react"
import { mutate } from "swr"
import useSWRInfinite from "swr/infinite"
import { type Page, unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import type { ApiError } from "@/lib/api/errors"
import { useGet } from "@/lib/api/hooks"
import type { CatalogQuery } from "@/lib/catalog"
import { INBOX_INTERVAL_MS } from "@/lib/messaging"
import { type Bid, TENDER_PAGE, type Tender, type TenderListState, type TenderView } from "@/lib/tenders"

const COUNTERS_KEY = "tender-counters"
const PREFIX = "tenders"
const QUIET = { shouldRetryOnError: false, revalidateOnFocus: true, refreshWhenHidden: false } as const

/** The lists on the screen: a global `mutate` skips the keys of `useSWRInfinite`, so each registers its own (as in `orders-hooks`). */
const lists = new Set<() => Promise<unknown>>()

/** How many open requests of the person have an answer to choose from, for the bell. */
export function useTenderCounters(enabled: boolean) {
  return useGet(enabled ? COUNTERS_KEY : null, () => api.GET("/v1/tenders/counters"), { ...QUIET, refreshInterval: INBOX_INTERVAL_MS })
}

/** One request; `null` reads nothing. */
export function useTender(id: string | null) {
  return useGet(id ? [PREFIX, "one", id] : null, () => api.GET("/v1/tenders/{id}", { params: { path: { id: id ?? "" } } }), QUIET)
}

/** A list page after page by the cursor; [name] tells one list from another. */
function usePages<T>(name: readonly string[], load: (cursor: string | undefined) => Promise<Page<T>>) {
  const pages = useSWRInfinite<Page<T>, ApiError>(
    (index, previous: Page<T> | null) => {
      if (index > 0 && !previous?.nextCursor) return null
      return [PREFIX, "list", ...name, index === 0 ? "" : previous?.nextCursor]
    },
    (key: readonly string[]) => load(key[key.length - 1] || undefined),
    QUIET,
  )
  const { mutate: reread } = pages
  useEffect(() => {
    const refresh = () => reread()
    lists.add(refresh)
    return () => {
      lists.delete(refresh)
    }
  }, [reread])
  const last = pages.data?.[pages.data.length - 1]
  return {
    items: pages.data?.flatMap((page) => page.items) ?? [],
    error: pages.error,
    isLoading: pages.isLoading,
    hasMore: Boolean(last?.nextCursor),
    loadingMore: pages.isValidating && pages.size > (pages.data?.length ?? 0),
    loadMore: () => pages.setSize(pages.size + 1),
  }
}

/** The requests of one tab of the board: the open ones by the filters, the answered ones, or the person's own. */
export function useTenderList(view: TenderView, state: TenderListState, filter: Pick<CatalogQuery, "category" | "cityId">) {
  const { cityId } = filter
  const categoryId = filter.category?.id
  const name = view === "BOARD" ? [view, categoryId ?? "", cityId ?? ""] : view === "MINE" ? [view, state] : [view]
  return usePages<Tender>(name, (cursor) => {
    const page = { limit: TENDER_PAGE, cursor }
    if (view === "BOARD") return unwrap(api.GET("/v1/tenders", { params: { query: { categoryId, cityId, ...page } } }))
    if (view === "ANSWERED") return unwrap(api.GET("/v1/tenders/answered", { params: { query: page } }))
    return unwrap(api.GET("/v1/tenders/mine", { params: { query: { state, ...page } } }))
  })
}

/** The answers to a request of the person, the newest first. */
export function useTenderBids(id: string) {
  return usePages<Bid>(["BIDS", id], (cursor) =>
    unwrap(api.GET("/v1/tenders/{id}/bids", { params: { path: { id }, query: { limit: TENDER_PAGE, cursor } } })),
  )
}

/** After a change every place that shows requests reads them again: the lists, the open request and the bell. */
export function refreshTenders() {
  return Promise.all([
    mutate((key) => key === COUNTERS_KEY || (Array.isArray(key) && key[0] === PREFIX && key[1] === "one")),
    ...[...lists].map((refresh) => refresh()),
  ])
}
