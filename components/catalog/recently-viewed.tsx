"use client"

import { useEffect, useMemo, useSyncExternalStore } from "react"
import { ListingsRail } from "@/components/feed/feed-rails"
import { api } from "@/lib/api/client"
import { useGet } from "@/lib/api/hooks"
import { VIEWED_KEY, parseViewed, prunedViewed, withViewed } from "@/lib/viewed"

const QUIET = { shouldRetryOnError: false, revalidateOnFocus: false } as const

/** Told when this tab changes the list; another tab tells through the `storage` event. */
const CHANGED = "egg-viewed-changed"

function stored(): string | null {
  try {
    return window.localStorage.getItem(VIEWED_KEY)
  } catch {
    return null
  }
}

function store(list: string[]) {
  try {
    window.localStorage.setItem(VIEWED_KEY, JSON.stringify(list))
    window.dispatchEvent(new Event(CHANGED))
  } catch {
    // A browser that keeps nothing (a private window, a full storage) simply has no «Вы смотрели».
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange)
  window.addEventListener(CHANGED, onChange)
  return () => {
    window.removeEventListener("storage", onChange)
    window.removeEventListener(CHANGED, onChange)
  }
}

/** The server knows nothing of the list: the page is drawn without it and the browser adds it. */
const nothingOnServer = () => null

/**
 * «Вы смотрели» (ADR 0032, level 2): the listings this browser opened last, the newest first. The list lives only in `localStorage`;
 * the API gives the cards of those the public still sees, and the others are forgotten. On the page of a listing [current] is not shown
 * and goes to the front of the list. Nothing is drawn while the list is empty.
 */
export function RecentlyViewed({ current, className }: { current?: string; className?: string }) {
  const raw = useSyncExternalStore(subscribe, stored, nothingOnServer)
  const ids = useMemo(() => parseViewed(raw).filter((id) => id !== current), [raw, current])
  useEffect(() => {
    if (current) store(withViewed(parseViewed(stored()), current))
  }, [current])
  const { data } = useGet(ids.length > 0 ? `viewed-${ids.join(",")}` : null, () => api.GET("/v1/listings/cards", { params: { query: { ids } } }), QUIET)
  useEffect(() => {
    if (!data) return
    const list = parseViewed(stored())
    // Only the listings that were asked about can be forgotten; the open one and one opened meanwhile stay.
    const next = prunedViewed(list, new Set(ids), new Set(data.items.map((item) => item.id)))
    if (next.length !== list.length) store(next)
  }, [data, ids])
  if (ids.length === 0 || !data || data.items.length === 0) return null
  return (
    <div className={className}>
      <ListingsRail listings={data.items} head={{ title: "Вы смотрели", href: "/listings", more: "Все услуги и товары" }} />
    </div>
  )
}
