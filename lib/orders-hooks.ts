"use client"

import { useEffect } from "react"
import { mutate } from "swr"
import useSWRInfinite from "swr/infinite"
import { unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import type { ApiError } from "@/lib/api/errors"
import type { Page } from "@/lib/api/answers"
import { useGet, useKnown } from "@/lib/api/hooks"
import { INBOX_INTERVAL_MS } from "@/lib/messaging"
import { ORDER_PAGE, type Order, type OrderListState, type OrderRole } from "@/lib/orders"
import { ORDERS, ORDER_COUNTERS, orderListOf, orderOf, pageKeyOf } from "@/lib/reads"

const QUIET = { shouldRetryOnError: false, revalidateOnFocus: true, refreshWhenHidden: false } as const

/**
 * The lists of the cabinet on the screen. A global `mutate` with a filter skips the keys of `useSWRInfinite` (SWR 2.4), so every list
 * registers its own `mutate` here, and `refreshOrders` calls them.
 */
const lists = new Set<() => Promise<unknown>>()

/** How many orders wait for the person, for the bell: read with the badge of the messages, every half minute (AC-23). */
export function useOrderCounters(enabled: boolean) {
  return useKnown(enabled ? ORDER_COUNTERS : null, { ...QUIET, refreshInterval: INBOX_INTERVAL_MS })
}

/** One order; `null` reads nothing. */
export function useOrder(id: string | null) {
  return useKnown(id ? orderOf(id) : null, QUIET)
}

const AS_NOW = { shouldRetryOnError: false, revalidateOnFocus: false } as const

/** The showcase as everybody sees it now: whether it takes orders (ADR 0065). An order and a chat do not know that; `null` reads nothing. */
export function useShowcaseNow(id: string | null) {
  return useGet(id ? ["showcase-now", id] : null, () => api.GET("/v1/creators/{id}", { params: { path: { id: id ?? "" } } }), AS_NOW)
}

const listingNow = (id: string) => ["listing-now", id] as const

/** A listing as everybody sees it now, for «Заказать снова»: its price may have changed, and it may be gone (`404`); `null` reads nothing. */
export function useListingNow(id: string | null) {
  return useGet(id ? listingNow(id) : null, () => api.GET("/v1/listings/{id}", { params: { path: { id: id ?? "" } } }), AS_NOW)
}

/** The master has changed the listing since it was read for «Заказать снова». */
export const rereadListing = (id: string) => mutate(listingNow(id))

/** The orders of a conversation, in any state, newest first, for the strip of the chat window; `null` reads nothing. */
export function useConversationOrders(conversationId: string | null) {
  return useGet(
    conversationId ? [ORDERS, "conversation", conversationId] : null,
    () => api.GET("/v1/orders", { params: { query: { conversationId: conversationId ?? "", limit: ORDER_PAGE } } }),
    { ...QUIET, refreshInterval: INBOX_INTERVAL_MS },
  )
}

/** The orders of the cabinet, page after page by the cursor: the person's role in them and active or closed. */
export function useOrderList(role: OrderRole, state: OrderListState) {
  const list = orderListOf(role, state)
  const pages = useSWRInfinite<Page<Order>, ApiError>(
    (index, previous: Page<Order> | null) => {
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
  const items = pages.data?.flatMap((page) => page.items) ?? []
  const last = pages.data?.[pages.data.length - 1]
  return {
    items,
    error: pages.error,
    isLoading: pages.isLoading && pages.data === undefined,
    hasMore: Boolean(last?.nextCursor),
    loadingMore: pages.isValidating && pages.size > (pages.data?.length ?? 0),
    loadMore: () => pages.setSize(pages.size + 1),
    reread: () => pages.mutate(),
  }
}

/** How many orders of the person are not finished, in both roles, in words ("20+" past one page); read when it is asked for. */
export function useOpenOrders(enabled: boolean): string | undefined {
  const { data } = useGet(
    enabled ? [ORDERS, "open"] : null,
    async () => {
      const [bought, sold] = await Promise.all(
        (["BUYER", "CREATOR"] as const).map((role) => api.GET("/v1/orders", { params: { query: { role, state: "ACTIVE", limit: ORDER_PAGE } } })),
      )
      // A person without a showcase may be refused the second list: what was bought is said all the same.
      return bought!.data && sold!.data ? { ...bought!, data: { ...bought!.data, items: [...bought!.data.items, ...sold!.data.items], nextCursor: bought!.data.nextCursor ?? sold!.data.nextCursor } } : bought!
    },
    QUIET,
  )
  if (!data) return undefined
  return `${data.items.length}${data.nextCursor ? "+" : ""}`
}

/** After a step every place that shows orders reads them again: the lists, the strip of the chat, the card and the bell. */
export function refreshOrders() {
  return Promise.all([
    mutate((key) => key === ORDER_COUNTERS.key || (Array.isArray(key) && key[0] === ORDERS)),
    ...[...lists].map((refresh) => refresh()),
  ])
}
