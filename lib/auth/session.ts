"use client"

import { useCallback } from "react"
import { mutate as mutateAll } from "swr"
import { expectOk } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { ApiError } from "@/lib/api/errors"
import { unwrap, useRead } from "@/lib/api/hooks"
import type { components } from "@/lib/api/schema"

export type Account = components["schemas"]["Account"]

/** The key of the read of the session; the layout says under it that nobody is signed in (`KnownAtStart`). */
export const SESSION_KEY = "session"

/**
 * What was read for everybody and says nothing about a person: the features of the backend, the categories, the cities found by a text.
 * Every other key of the cache belongs to the person who was here (the session, conversations, counters, the cabinet, the administration).
 */
export function isPublicKey(key: unknown): boolean {
  return typeof key === "string" && (key === "features" || key === "categories" || key.startsWith("cities-"))
}

/**
 * Forgets everything that was read for the person who was here. Another person may sign in on this device next, in the same tab and
 * without a reload, and must never see a trace of the last one. What is public stays: without it (the features of the backend) the page
 * would not know what it may show until the next read, and nothing reads again by itself.
 */
export function forgetEverything() {
  return mutateAll((key) => !isPublicKey(key), undefined, { revalidate: false })
}

/** The signed-in account, or `null` for a guest: `401` from `GET /v1/me` is not an error, it is the answer "nobody". */
export async function loadSession(): Promise<Account | null> {
  try {
    return await unwrap(api.GET("/v1/me"))
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

/** The state of the session for the header and the pages: who is signed in (if anybody) and what they may open. */
export function useSession() {
  const { data, isLoading: reading, mutate } = useRead<Account | null>(SESSION_KEY, loadSession, {
    shouldRetryOnError: false,
    revalidateOnFocus: true,
  })
  // SWR calls the first read of the browser loading even when the server has already said that nobody is signed in.
  const isLoading = reading && data === undefined
  const account = data ?? null
  const signOut = useCallback(async () => {
    await api.POST("/v1/auth/logout")
    await forgetEverything()
    await mutate(null, { revalidate: false })
  }, [mutate])
  /** Deletes the account (AC-34): the API ends every session at once, so there is nothing to log out of; only what was read is forgotten. */
  const deleteAccount = useCallback(async () => {
    await expectOk(api.DELETE("/v1/me"))
    await forgetEverything()
    await mutate(null, { revalidate: false })
  }, [mutate])
  return {
    account,
    isLoading,
    isGuest: !isLoading && account === null,
    isCreator: account?.roles.includes("CREATOR") ?? false,
    isAdmin: account?.roles.includes("ADMIN") ?? false,
    refresh: () => mutate(),
    /** The account as a change of the settings answered it (the name, the address that waits): no second call is needed. */
    changed: (changed: Account) => mutate(changed, { revalidate: false }),
    /** Right after a successful login: the account is known from its answer, no second call is needed. */
    signedIn: async (signed: Account) => {
      await forgetEverything()
      return mutate(signed, { revalidate: false })
    },
    signOut,
    deleteAccount,
  }
}
