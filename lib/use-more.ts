"use client"

import { useCallback, useState } from "react"
import { errorTextOf } from "@/lib/api/errors"
import type { Page } from "@/lib/api/hooks"
import { grownList, keepGrown } from "@/lib/grown-lists"

/**
 * A list whose first page came from the server (so it is in the HTML) and whose next pages are read in the browser by the cursor.
 * A page that changes its filters is a new address and so a new render: key the component by that address and it starts over.
 *
 * [name] says which list it is, with its filters: under it the added pages are kept, and a person who comes back finds them (ADR 0062).
 */
export function useMore<T>(name: string, initial: Page<T>, loadPage: (cursor: string) => Promise<Page<T>>) {
  const [{ items, cursor }, setList] = useState(
    () => grownList(name, initial) ?? { items: initial.items, cursor: initial.nextCursor ?? null },
  )
  const [loading, setLoading] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const loadMore = useCallback(async () => {
    if (cursor === null || loading) return
    setLoading(true)
    setFailure(null)
    try {
      const page = await loadPage(cursor)
      const list = { items: [...items, ...page.items], cursor: page.nextCursor ?? null }
      setList(list)
      keepGrown(name, initial, list.items, list.cursor)
    } catch (error) {
      setFailure(errorTextOf(error))
    } finally {
      setLoading(false)
    }
  }, [cursor, initial, items, loading, loadPage, name])

  return { items, cursor, hasMore: cursor !== null, loading, failure, loadMore }
}
