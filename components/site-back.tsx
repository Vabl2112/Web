"use client"

import { mutate, useSWRConfig } from "swr"
import { useSiteBack } from "@/hooks/use-site-back"
import { mayPass } from "@/lib/api/errors"

/**
 * Reads again what has failed while the site was silent (ADR 0089): who is signed in, the features, the lists that show no failure of their
 * own. A `LoadFailure` on the page has its own way to read again, so what is being read already is left alone.
 */
export function SiteBack() {
  const { cache } = useSWRConfig()
  useSiteBack(() => {
    setTimeout(() => {
      for (const name of [...cache.keys()]) {
        const entry = cache.get(name) as { error?: unknown; isValidating?: boolean; _k?: unknown } | undefined
        if (!entry?.error || entry.isValidating || !mayPass(entry.error)) continue
        // A list read page after page goes by its own name; everything else by the key it was read with.
        void mutate((name.startsWith("$inf$") ? name : entry._k) as string)
      }
    })
  })
  return null
}
