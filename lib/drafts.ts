/**
 * What is typed and not sent or saved yet (ADR 0061), so that a closed window, another page, a reload or the end of the session does not
 * take it away. It lives in `sessionStorage`: only in this tab and until it is closed, so nothing of it stays on somebody else's computer.
 * The key has the id of the account: another person in the same tab never sees it.
 */
const PREFIX = "egg-draft:"

export const draftKey = (accountId: string, place: string) => `${PREFIX}${accountId}:${place}`

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value)

/** The draft under [key], or `null`. A form that has got a new field since then takes the field from [blank]. */
export function readDraft<T>(key: string, blank: T): T | null {
  try {
    const kept: unknown = JSON.parse(window.sessionStorage.getItem(key) ?? "null")
    if (kept === null || typeof kept !== typeof blank || Array.isArray(kept) !== Array.isArray(blank)) return null
    return (isRecord(kept) && isRecord(blank) ? { ...blank, ...kept } : kept) as T
  } catch {
    return null
  }
}

/** Keeps the draft; one that says no more than the [blank] form is no draft. */
export function keepDraft<T>(key: string, value: T, blank: T) {
  try {
    const text = JSON.stringify(value)
    if (text === JSON.stringify(blank)) window.sessionStorage.removeItem(key)
    else window.sessionStorage.setItem(key, text)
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
