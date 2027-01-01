"use client"

import { mutate } from "swr"
import { useKnown } from "@/lib/api/hooks"
import { CATEGORIES, MY_CALCULATOR, MY_CHECKLIST, MY_LISTINGS, MY_NOTIFICATIONS, MY_PORTFOLIO, MY_POSTS, MY_PROFILE, myStatistics } from "@/lib/reads"

const QUIET = { shouldRetryOnError: false, revalidateOnFocus: false } as const

/**
 * What the team decides and what the master changes on another device: read again on the return to the tab, but not at every glance
 * (ADR 0084). A form that is open keeps what it began with.
 */
const LIVE = { shouldRetryOnError: false, revalidateOnFocus: true, focusThrottleInterval: 30_000 } as const

/**
 * The showcase of the signed-in person. `403` is not a failure: this person has no showcase yet (`notCreator`). `enabled: false` reads
 * nothing, for a place that is shown to buyers too (the menu of the cabinet).
 */
export function useMyProfile(enabled = true) {
  const { data, error, isLoading, mutate: change } = useKnown(enabled ? MY_PROFILE : null, LIVE)
  return { profile: data, error, isLoading, change, notCreator: error?.status === 403 }
}

export function useChecklist() {
  return useKnown(MY_CHECKLIST, LIVE)
}

/** The list of categories with what went wrong: `CategoriesPending` shows it in place of a form that needs the list. */
export function useCategoryList() {
  const { data, error, mutate } = useKnown(CATEGORIES, QUIET)
  return { categories: data?.items ?? [], error: data ? undefined : error, retry: () => mutate() }
}

export function useCategories() {
  return useCategoryList().categories
}

export function useMyListings() {
  return useKnown(MY_LISTINGS, LIVE)
}

export function useMyPortfolio() {
  return useKnown(MY_PORTFOLIO, LIVE)
}

export function useMyPosts() {
  return useKnown(MY_POSTS, LIVE)
}

/** The statistics of the showcase for the last [weeks]. */
export function useMyStatistics(weeks: number) {
  return useKnown(myStatistics(weeks), QUIET)
}

/** After any change in the cabinet: reads the showcase, the checklist, the listings and the works again. */
export function refreshCabinet() {
  return mutate((key) => typeof key === "string" && key.startsWith("my-"))
}

/** The price calculator of the showcase. `404` is not a failure: there is none yet (`none`). */
export function useMyCalculator() {
  const { data, error, isLoading, mutate: change } = useKnown(MY_CALCULATOR, QUIET)
  return { calculator: data, isLoading, change, none: error?.status === 404, error: error?.status === 404 ? undefined : error }
}

/** The e-mail settings of the signed-in person; `enabled` is off while there is nothing to set (messaging is off in the backend). */
export function useNotificationSettings(enabled: boolean) {
  const { data, error, isLoading, mutate: change } = useKnown(enabled ? MY_NOTIFICATIONS : null, QUIET)
  return { settings: data, error, isLoading, change }
}
