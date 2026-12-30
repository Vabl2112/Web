"use client"

import { useSyncExternalStore } from "react"
import { SITE_TIME_ZONE } from "@/lib/format"

const nothingToWatch = () => () => {}

/**
 * The time zone for the hours that a page shows: the one of the browser. The server that draws the page does not know it, so there, and
 * until the code of the page has arrived, it is the one of the site (ADR 0067). For most people the two are the same.
 */
export function useTimeZone(): string | undefined {
  return useSyncExternalStore<string | undefined>(
    nothingToWatch,
    () => undefined,
    () => SITE_TIME_ZONE,
  )
}
