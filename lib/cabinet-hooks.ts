"use client"

import { mutate } from "swr"
import { api } from "@/lib/api/client"
import { useGet } from "@/lib/api/hooks"

// Every read of the cabinet has a key that starts with `my-`, so one call can refresh them all after a change.
export const PROFILE_KEY = "my-creator-profile"
export const CHECKLIST_KEY = "my-checklist"
export const LISTINGS_KEY = "my-listings"
export const PORTFOLIO_KEY = "my-portfolio"
export const POSTS_KEY = "my-posts"

const QUIET = { shouldRetryOnError: false, revalidateOnFocus: false } as const
const MY_LISTINGS_PAGE = 60

/**
 * The showcase of the signed-in person. `403` is not a failure: this person has no showcase yet (`notCreator`). `enabled: false` reads
 * nothing, for a place that is shown to buyers too (the menu of the cabinet).
 */
export function useMyProfile(enabled = true) {
  const { data, error, isLoading, mutate: change } = useGet(enabled ? PROFILE_KEY : null, () => api.GET("/v1/me/creator-profile"), QUIET)
  return { profile: data, error, isLoading, change, notCreator: error?.status === 403 }
}

export function useChecklist() {
  return useGet(CHECKLIST_KEY, () => api.GET("/v1/me/creator-profile/publication-checklist"), QUIET)
}

/** The list of categories with what went wrong: `CategoriesPending` shows it in place of a form that needs the list. */
export function useCategoryList() {
  const { data, error, mutate } = useGet("categories", () => api.GET("/v1/categories"), QUIET)
  return { categories: data?.items ?? [], error: data ? undefined : error, retry: () => mutate() }
}

export function useCategories() {
  return useCategoryList().categories
}

/** The first page of the listings of the creator; one page is up to 60, far more than a showcase has in the first versions. */
export function useMyListings() {
  return useGet(LISTINGS_KEY, () => api.GET("/v1/me/listings", { params: { query: { limit: MY_LISTINGS_PAGE } } }), QUIET)
}

export function useMyPortfolio() {
  return useGet(PORTFOLIO_KEY, () => api.GET("/v1/me/portfolio-items"), QUIET)
}

/** The newest posts of the showcase in any review state (ADR 0025); at ten posts a day one page of 60 covers the recent ones. */
export function useMyPosts() {
  return useGet(POSTS_KEY, () => api.GET("/v1/me/posts", { params: { query: { limit: MY_LISTINGS_PAGE } } }), QUIET)
}

/** After any change in the cabinet: reads the showcase, the checklist, the listings and the works again. */
export function refreshCabinet() {
  return mutate((key) => typeof key === "string" && key.startsWith("my-"))
}

export const CALCULATOR_KEY = "my-calculator"

/** The price calculator of the showcase. `404` is not a failure: there is none yet (`none`). */
export function useMyCalculator() {
  const { data, error, isLoading, mutate: change } = useGet(CALCULATOR_KEY, () => api.GET("/v1/me/calculator"), QUIET)
  return { calculator: data, isLoading, change, none: error?.status === 404, error: error?.status === 404 ? undefined : error }
}

export const NOTIFICATIONS_KEY = "my-notification-settings"

/** The e-mail settings of the signed-in person; `enabled` is off while there is nothing to set (messaging is off in the backend). */
export function useNotificationSettings(enabled: boolean) {
  const { data, error, isLoading, mutate: change } = useGet(enabled ? NOTIFICATIONS_KEY : null, () => api.GET("/v1/me/notification-settings"), QUIET)
  return { settings: data, error, isLoading, change }
}
