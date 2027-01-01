"use client"

import { useSWRConfig } from "swr"
import { api } from "@/lib/api/client"
import { useGet } from "@/lib/api/hooks"
import type { components } from "@/lib/api/schema"

/** An administrator switches a feature once in months: a move between pages does not ask about it again (ADR 0062). */
const FEATURES_HOLD_MS = 5 * 60_000

export type Features = components["schemas"]["Features"]

/** While the answer has not come (or failed) every feature counts as off, so no page shows a part that the backend may refuse with `404`. */
const OFF: Features = { messaging: false, siteFeedback: false, support: false, orders: false, tenders: false, push: false }

/** The key of the read; the layout gives the answer the server had under it (`KnownAtStart`). */
export const FEATURES_KEY = "features"

/** The feature flags of the deployed backend (`GET /v1/meta/client-versions`), read once and shared by every component. */
export function useFeatures(): Features {
  return useKnownFeatures() ?? OFF
}

/** The same, and `undefined` until the answer has come: for a text that would otherwise say that something is off. */
export function useKnownFeatures(): Features | undefined {
  const { data } = useGet(FEATURES_KEY, () => api.GET("/v1/meta/client-versions"), {
    shouldRetryOnError: false,
    revalidateOnFocus: false,
    dedupingInterval: FEATURES_HOLD_MS,
  })
  return data?.features
}

/** Reads the features again after an administrator has switched one (ADR 0045), for the header and the menus of the open page. */
export function useRefreshFeatures() {
  const { mutate } = useSWRConfig()
  return () => mutate(FEATURES_KEY)
}
