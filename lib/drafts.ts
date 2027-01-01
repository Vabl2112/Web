import { isUnchanged, ownChangesOver } from "@/lib/own-changes"

/**
 * What is typed and not sent or saved yet (ADR 0061), so that a closed window, another page, a reload or the end of the session does not
 * take it away. It lives in `sessionStorage`: only in this tab and until it is closed, so nothing of it stays on somebody else's computer.
 * The key has the id of the account: another person in the same tab never sees it.
 */
const PREFIX = "egg-draft:"

/** What is kept: the form as it was left, and what it had begun with, which tells what the person has changed (ADR 0084). */
interface Kept {
  value: unknown
  base: unknown
}

export const draftKey = (accountId: string, place: string) => `${PREFIX}${accountId}:${place}`

const isKept = (value: unknown): value is Kept => typeof value === "object" && value !== null && "value" in value && "base" in value

/**
 * The draft under [key], or `null`: what the person had changed, over the form as it begins now ([blank]). What was saved meanwhile from
 * another window or device stays as it is, and so does a field the form has got since then.
 */
export function readDraft<T>(key: string, blank: T): T | null {
  try {
    const kept: unknown = JSON.parse(window.sessionStorage.getItem(key) ?? "null")
    if (!isKept(kept) || typeof kept.value !== typeof blank || Array.isArray(kept.value) !== Array.isArray(blank)) return null
    const draft = ownChangesOver(kept.base as T, kept.value as T, blank)
    return isUnchanged(blank, draft) ? null : draft
  } catch {
    return null
  }
}

/** Keeps the draft; one that says no more than the [blank] form is no draft. */
export function keepDraft<T>(key: string, value: T, blank: T) {
  try {
    if (isUnchanged(blank, value)) window.sessionStorage.removeItem(key)
    else window.sessionStorage.setItem(key, JSON.stringify({ value, base: blank } satisfies Kept))
  } catch {
    // The storage is off or full: the form works as it did, only without a draft.
  }
}

export function dropDraft(key: string) {
  try {
    window.sessionStorage.removeItem(key)
  } catch {
    // The same.
  }
}

/** Everything the person who has left had typed in this tab. */
export function forgetDrafts() {
  try {
    for (const key of Object.keys(window.sessionStorage)) if (key.startsWith(PREFIX)) window.sessionStorage.removeItem(key)
  } catch {
    // The same.
  }
}
