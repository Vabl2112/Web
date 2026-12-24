/**
 * The page that is on its way (ADR 0055). `instrumentation-client.ts` tells when the router starts, the line on top of the window
 * (`components/navigation-progress.tsx`) shows it and tells when the page has come.
 */
let waiting = false
let limit: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

/** A page that has not come by then will not: it answered with the page the person is on, or the way was given up. */
export const LONGEST_WAIT_MS = 20_000

function set(next: boolean) {
  clearTimeout(limit)
  limit = next ? setTimeout(() => set(false), LONGEST_WAIT_MS) : undefined
  if (waiting === next) return
  waiting = next
  for (const listener of listeners) listener()
}

/** The router goes to [url] from the page at [here]; a jump within the page has nothing to wait for. */
export function navigationStarted(url: string, here: string) {
  const [target, current] = [new URL(url, here), new URL(here)]
  set(target.origin === current.origin && (target.pathname !== current.pathname || target.search !== current.search))
}

export const navigationEnded = () => set(false)
export const isNavigating = () => waiting

export function onNavigation(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
