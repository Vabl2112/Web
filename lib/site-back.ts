/**
 * The wait for a site that has fallen silent (ADR 0089): during a deploy or a fault the API answers nothing for a minute, and what an open
 * page could not read stayed unread until the person pressed a button. Now the tab asks quietly whether the site answers again, and tells
 * the page when it does. There is one wait for the whole tab, however many reads have failed.
 */

/** Raised on the window when the site answers again. */
export const SITE_BACK_EVENT = "egg:site-back"

const PROBE = "/api/v1/meta/client-versions"
const PROBE_LIMIT_MS = 10_000
const PAUSE_MS = 5_000
/** Two minutes of questions every five seconds; a longer silence is no deploy, and the questions become rare. */
const OFTEN = 24
const RARE_PAUSE_MS = 30_000
const LONGEST_PAUSE_MS = 60_000
/** All the open tabs of a site would come back in the same second otherwise. */
const SPREAD_MS = 2_000
/** After so long without a failure the next one is a new story. */
const CALM_MS = 5 * 60_000

/**
 * The pause before the next question: [asked] is how many there were in this wait, [returns] how often the site has lately been found
 * answering while something on the page failed all the same. Such a failure does not pass by itself, so the page tries ever more seldom.
 */
export function pauseOf(asked: number, returns: number): number {
  return Math.min(LONGEST_PAUSE_MS, Math.max(asked < OFTEN ? PAUSE_MS : RARE_PAUSE_MS, PAUSE_MS * 3 ** returns))
}

let waiting = false
let returns = 0
let returnedAt = 0
const listeners = new Set<() => void>()

function setWaiting(now: boolean) {
  waiting = now
  listeners.forEach((listener) => listener())
}

/** Whether the tab is waiting for the site; for `useSyncExternalStore`, with [onAwaiting]. */
export const isAwaiting = () => waiting

export function onAwaiting(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

async function answers(): Promise<boolean> {
  try {
    return (await fetch(PROBE, { cache: "no-store", signal: AbortSignal.timeout(PROBE_LIMIT_MS) })).ok
  } catch {
    return false
  }
}

const inSight = () =>
  new Promise<void>((resolve) => {
    if (document.visibilityState === "visible") return resolve()
    const look = () => {
      if (document.visibilityState !== "visible") return
      document.removeEventListener("visibilitychange", look)
      resolve()
    }
    document.addEventListener("visibilitychange", look)
  })

/** Something could not be read because the site did not answer: waits until it does, unless the tab is waiting already. */
export async function awaitSite(): Promise<void> {
  if (waiting || typeof window === "undefined") return
  if (Date.now() - returnedAt > CALM_MS) returns = 0
  setWaiting(true)
  for (let asked = 0; ; asked++) {
    await new Promise((resolve) => setTimeout(resolve, pauseOf(asked, returns) + Math.random() * SPREAD_MS))
    // A tab out of sight asks for nothing.
    await inSight()
    if (await answers()) break
  }
  returns++
  returnedAt = Date.now()
  setWaiting(false)
  window.dispatchEvent(new Event(SITE_BACK_EVENT))
}
