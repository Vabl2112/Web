"use client"

import { useCallback } from "react"
import { SWRConfig, mutate as mutateAll } from "swr"
import { expectOk } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { ApiError } from "@/lib/api/errors"
import { unwrap, useRead } from "@/lib/api/hooks"
import type { components } from "@/lib/api/schema"
import { forgetReturnTo } from "@/lib/auth/return-to"
import { tellOtherTabs } from "@/lib/auth/tabs"
import { forgetDrafts } from "@/lib/drafts"
import { forgetGrownLists } from "@/lib/grown-lists"
import { closeAllNotices } from "@/lib/push"
import { SESSION } from "@/lib/reads"

export type Account = components["schemas"]["Account"]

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
 *
 * The lists that are read page after page (`useSWRInfinite`) are kept once more as a whole, under keys of SWR's own that a `mutate` with a
 * filter passes over: they are named one by one.
 *
 * With [readAgain] the next person is here already. For two seconds after a read SWR does not repeat it, also when its answer is forgotten:
 * a page opened in that time would wait for the data of the next person for ever. The session itself is known from the login.
 */
export async function forgetEverything({ readAgain = false } = {}) {
  forgetGrownLists()
  const how = { revalidate: (_: unknown, key: unknown) => readAgain && key !== SESSION.key }
  const lists = [...SWRConfig.defaultValue.cache.keys()].filter((key) => key.startsWith("$inf$"))
  await Promise.all([
    mutateAll((key) => !isPublicKey(key), undefined, how),
    ...lists.map((key) => mutateAll(key, undefined, how)),
  ])
}

/** Whose pages this tab has shown. It stays when the session ends, so that another person after this one is noticed. */
let person: string | null = null

/** Whether the tab was showing the pages of somebody else than [id] until now; from now on it shows the ones of [id]. */
export function isAnotherPerson(id: string): boolean {
  const another = person !== null && person !== id
  person = id
  return another
}

/** Whether this tab has shown the pages of a signed-in person. */
export function hasShownPerson(): boolean {
  return person !== null
}

/** The person has left: a full load, not a push of the router, drops what no cache knows of (what is typed, answers on their way). */
async function leaveTo(path: string) {
  tellOtherTabs("signed-out")
  forgetReturnTo()
  forgetDrafts()
  await Promise.all([forgetEverything(), closeAllNotices()])
  window.location.assign(path)
}

/** The signed-in account, or `null` for a guest: `401` from `GET /v1/me` is not an error, it is the answer "nobody". */
export async function loadSession(): Promise<Account | null> {
  try {
    return await unwrap(SESSION.load(api))
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

/**
 * How long the answer who is signed in holds: the parts of every page ask for it, and a move between pages would read it anew (ADR 0062).
 * A session that has ended shows before that: any call of the API answers `401` then, and the other tabs tell this one.
 */
const SESSION_HOLDS_MS = 60_000

/** The state of the session for the header and the pages: who is signed in (if anybody) and what they may open. */
export function useSession() {
  const { data, error, isLoading, mutate } = useRead<Account | null>(SESSION.key, loadSession, {
    shouldRetryOnError: false,
    revalidateOnFocus: true,
    dedupingInterval: SESSION_HOLDS_MS,
  })
  const account = data ?? null
  const hasFailed = data === undefined && error !== undefined
  /** Ends the session and opens [path], the front page by default. Throws when the API did not end it: the person is still signed in then and must be told. */
  const signOut = useCallback(async (path = "/") => {
    try {
      await expectOk(api.POST("/v1/auth/logout"))
    } catch (error) {
      // There was no session any more: that is what the person wanted.
      if (!(error instanceof ApiError && error.status === 401)) throw error
    }
    await leaveTo(path)
  }, [])
  /** Deletes the account (AC-34): the API ends every session at once, so there is nothing to log out of; only what was read is forgotten. */
  const deleteAccount = useCallback(async () => {
    await expectOk(api.DELETE("/v1/me"))
    await leaveTo("/account-deleted")
  }, [])
  return {
    account,
    /** Nobody knows yet who is here. A site that did not answer is such a case, too: a person who is signed in must not look like a guest (ADR 0089). */
    isLoading: isLoading || hasFailed,
    isGuest: !isLoading && !hasFailed && account === null,
    /** The API did not say who is here (no network, a failure of the server): a private page has nothing to show and must say so. */
    hasFailed,
    /** The API has said that nobody is signed in; not the moment of signing out, when nothing is known any more. */
    hasEnded: data === null,
    isCreator: account?.roles.includes("CREATOR") ?? false,
    isAdmin: account?.roles.includes("ADMIN") ?? false,
    refresh: () => mutate(),
    /** The account as a change of the settings answered it (the name, the address that waits): no second call is needed. */
    changed: (changed: Account) => mutate(changed, { revalidate: false }),
    /** Right after a successful login: the account is known from its answer, no second call is needed. */
    signedIn: async (signed: Account) => {
      await forgetEverything({ readAgain: true })
      isAnotherPerson(signed.id)
      await mutate(signed, { revalidate: false })
      tellOtherTabs("signed-in")
    },
    signOut,
    deleteAccount,
  }
}
