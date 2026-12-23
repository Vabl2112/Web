"use client"

import { type ReactNode, useMemo } from "react"
import { SWRConfig } from "swr"
import type { components } from "@/lib/api/schema"
import { SESSION_KEY } from "@/lib/auth/session"
import { FEATURES_KEY } from "@/lib/features"

interface KnownAtStartProps {
  /** The answer of `GET /v1/meta/client-versions`, with the features of the backend. */
  versions?: components["schemas"]["ClientVersions"]
  /** The browser has no session: nobody is signed in. Otherwise only the browser can say who it is. */
  guest: boolean
  children: ReactNode
}

/**
 * What the server knew when it drew the page, for the reads of the browser with the same keys: the parts that depend on it are in the
 * first HTML instead of appearing after the browser has asked. The browser still asks, so a change shows as before.
 */
export function KnownAtStart({ versions, guest, children }: KnownAtStartProps) {
  const value = useMemo(
    () => ({ fallback: { ...(versions ? { [FEATURES_KEY]: versions } : {}), ...(guest ? { [SESSION_KEY]: null } : {}) } }),
    [versions, guest],
  )
  return <SWRConfig value={value}>{children}</SWRConfig>
}
