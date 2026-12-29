"use client"

import { useEffect } from "react"
import { mutate } from "swr"
import useSWRInfinite from "swr/infinite"
import { type Page, unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import type { ApiError } from "@/lib/api/errors"
import { useKnown } from "@/lib/api/hooks"
import type { CatalogQuery } from "@/lib/catalog"
import { INBOX_INTERVAL_MS } from "@/lib/messaging"
import { type ListRead, TENDERS, TENDER_COUNTERS, bidListOf, pageKeyOf, tenderListOf, tenderOf } from "@/lib/reads"
import type { TenderListState, TenderView } from "@/lib/tenders"

const QUIET = { shouldRetryOnError: false, revalidateOnFocus: true, refreshWhenHidden: false } as const

/** The lists on the screen: a global `mutate` skips the keys of `useSWRInfinite`, so each registers its own (as in `orders-hooks`). */
const lists = new Set<() => Promise<unknown>>()

/** How many open requests of the person have an answer to choose from, for the bell. */
export function useTenderCounters(enabled: boolean) {
  return useKnown(enabled ? TENDER_COUNTERS : null, { ...QUIET, refreshInterval: INBOX_INTERVAL_MS })
}

/** One request; `null` reads nothing. */
export function useTender(id: string | null) {
  return useKnown(id ? tenderOf(id) : null, QUIET)
}

/** A list page after page by the cursor. */
function usePages<T>(list: ListRead<T>) {
  const pages = useSWRInfinite<Page<T>, ApiError>(
    (index, previous: Page<T> | null) => {
      if (index > 0 && !previous?.nextCursor) return null
      return pageKeyOf(list, index === 0 ? "" : (previous?.nextCursor ?? ""))
    },
    (key: readonly string[]) => unwrap(list.load(api, key[key.length - 1] || undefined)),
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
    isLoading: pages.isLoading && pages.data === undefined,
    hasMore: Boolean(last?.nextCursor),
    loadingMore: pages.isValidating && pages.size > (pages.data?.length ?? 0),
    loadMore: () => pages.setSize(pages.size + 1),
    reread: () => pages.mutate(),
  }
}

/** The requests of one tab of the board. */
export function useTenderList(view: TenderView, state: TenderListState, { category, cityId }: Pick<CatalogQuery, "category" | "cityId">) {
  return usePages(tenderListOf(view, state, category?.id, cityId))
}

/** The answers to a request of the person. */
export function useTenderBids(id: string) {
  return usePages(bidListOf(id))
}

/** After a change every place that shows requests reads them again: the lists, the open request and the bell. */
export function refreshTenders() {
  return Promise.all([
    mutate((key) => key === TENDER_COUNTERS.key || (Array.isArray(key) && key[0] === TENDERS && key[1] === "one")),
    ...[...lists].map((refresh) => refresh()),
  ])
}
