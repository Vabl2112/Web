"use client"

import { type ReactNode, useEffect, useMemo, useState } from "react"
import { SWRConfig, unstable_serialize, useSWRConfig } from "swr"
import { unstable_serialize as serializeList } from "swr/infinite"
import { CityAtStart } from "@/hooks/use-city"
import type { components } from "@/lib/api/schema"
import { FEATURES_KEY } from "@/lib/features"
import type { KnownRead } from "@/lib/page-start"
import { SESSION } from "@/lib/reads"

interface KnownAtStartProps {
  /** The answer of `GET /v1/meta/client-versions`, with the features of the backend. */
  versions?: components["schemas"]["ClientVersions"]
  /** The browser has no session: nobody is signed in. */
  guest: boolean
  /** The city the person chose last, as it is stored. */
  city: string | null
  /** What was read for the person who opens a page of their own (ADR 0067, 0086); empty on every other page. */
  personal: KnownRead[]
  children: ReactNode
}

const keyOf = ({ key, list }: KnownRead) => (list ? serializeList(() => key) : unstable_serialize(key))
const valueOf = ({ data, list }: KnownRead) => (list ? [data] : data)

/**
 * In the browser the data of a person goes into the cache of SWR itself, as if the browser had read it, and not into the `fallback` below:
 * what stands there shows again as soon as the cache is emptied, so the next person to sign in in this tab would see the data of the last
 * one. From the cache it goes with everything else (`forgetEverything`).
 */
function keepAsRead(personal: KnownRead[]) {
  // `_k` is how SWR finds the entry for a `mutate` with a filter; it puts it there itself with the first read of its own.
  for (const known of personal) SWRConfig.defaultValue.cache.set(keyOf(known), { data: valueOf(known), _k: known.key } as { data: unknown })
}

/**
 * What the server knew when it drew the page, for the reads of the browser with the same keys: the parts that depend on it are in the
 * first HTML instead of appearing after the browser has asked. The browser still asks, so a change shows as before.
 */
export function KnownAtStart({ versions, guest, city, personal, children }: KnownAtStartProps) {
  // Once, before the first part of the page looks for its data.
  useState(() => {
    if (typeof window !== "undefined") keepAsRead(personal)
  })
  const value = useMemo(
    () => ({
      fallback: {
        ...(versions ? { [FEATURES_KEY]: versions } : {}),
        ...(guest ? { [SESSION.key as string]: null } : {}),
        // One server draws the pages of everybody, so there the data never touches the cache, which they would share.
        ...(typeof window === "undefined" ? Object.fromEntries(personal.map((known) => [keyOf(known), valueOf(known)])) : {}),
      },
    }),
    [versions, guest, personal],
  )
  return (
    <CityAtStart value={city}>
      <SWRConfig value={value}>{children}</SWRConfig>
    </CityAtStart>
  )
}

/**
 * What the server has read under [key], for a part that reads anew at every opening, such as the feed: it is good for the opening that the
 * page came with, and then it is gone.
 */
export function useReadAtStart<T>(key: string): T | undefined {
  const { cache, fallback } = useSWRConfig()
  const [data] = useState(() => (typeof window === "undefined" ? fallback[key] : cache.get(key)?.data) as T | undefined)
  useEffect(() => {
    cache.delete(key)
  }, [cache, key])
  return data
}
