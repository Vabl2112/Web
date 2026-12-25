import { returnToOf } from "@/lib/api/client"

/**
 * Where a person was going when they registered (the form of an order), until the address is confirmed: the link of the letter opens a new
 * page that knows nothing of it. It is kept in this browser for as long as the link lives.
 */
const KEY = "egg-return-to"
const LIFETIME_MS = 24 * 60 * 60 * 1000

/** The path that was kept as [text], or `/` when there is none, it is too old or it is not a path of this site. */
export function keptPath(text: string | null, now: number): string {
  if (!text) return "/"
  try {
    const kept: unknown = JSON.parse(text)
    if (typeof kept !== "object" || kept === null || !("path" in kept) || !("at" in kept)) return "/"
    const { path, at } = kept
    if (typeof path !== "string" || typeof at !== "number" || now - at > LIFETIME_MS) return "/"
    return returnToOf(path)
  } catch {
    return "/"
  }
}

export function keepReturnTo(path: string) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ path, at: Date.now() }))
  } catch {
    // The browser keeps nothing for sites: the link of the letter then leads to the cabinet, as without this.
  }
}

export function keptReturnTo(): string {
  try {
    return keptPath(window.localStorage.getItem(KEY), Date.now())
  } catch {
    return "/"
  }
}

export function forgetReturnTo() {
  try {
    window.localStorage.removeItem(KEY)
  } catch {
    // Nothing was kept.
  }
}
