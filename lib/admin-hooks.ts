"use client"

import { mutate } from "swr"
import { api } from "@/lib/api/client"
import { useGet } from "@/lib/api/hooks"

/** Every read of the administration has a key that starts with `admin-`, so one call refreshes the queues and the open showcase after a decision. */
export const ADMIN_PREFIX = "admin-"

export const queueKey = (state: string) => `${ADMIN_PREFIX}queue-${state}`
export const creatorKey = (id: string) => `${ADMIN_PREFIX}creator-${id}`
export const decisionsKey = (userId: string, limit: number) => `${ADMIN_PREFIX}decisions-${userId}-${limit}`
export const complaintsKey = (state: string) => `${ADMIN_PREFIX}complaints-${state}`

/** How much waits in every queue; read again after each decision and when the person comes back to the tab of the browser. */
export function useModerationCounters() {
  return useGet(`${ADMIN_PREFIX}counters`, () => api.GET("/v1/admin/moderation/counters"), { shouldRetryOnError: false })
}

export function refreshAdmin() {
  return mutate((key) => typeof key === "string" && key.startsWith(ADMIN_PREFIX))
}
