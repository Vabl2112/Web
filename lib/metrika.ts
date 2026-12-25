/**
 * Yandex Metrika by the terms of the site (ADR 0033, ADR 0060): how the browser keeps a refusal, which pages are counted and under what
 * address. The counter is `components/metrika.tsx`. Nothing here may import a module of the app: the Playwright config imports this file
 * too.
 */

/** The key of the refusal in `localStorage`. The banner of ADR 0033 kept its answers under it too, and a refusal given there still holds. */
export const METRIKA_CHOICE_KEY = "egg.metrika"

/** The loader of the counter. */
export const METRIKA_SCRIPT = "https://mc.yandex.ru/metrika/tag.js"

/**
 * The options of `ym(id, "init", ...)`. The site changes pages without loading them, so the counter sends nothing by itself (`defer`)
 * and each page is sent with `hit`. Webvisor records the screen and what is typed: it stays off. The maps of clicks stay off too: Metrika
 * shows them over the page in a frame, and the site may not be framed (`X-Frame-Options: DENY`), so nobody could see those clicks.
 */
export const METRIKA_OPTIONS = { defer: true, clickmap: false, trackLinks: true, accurateTrackBounce: true, webvisor: false } as const

/** The number of the counter from `EGG_METRIKA_ID`: digits only; anything else (nothing, a typo) means that there is no counter. */
export function metrikaIdOf(raw: string | undefined): number | null {
  const value = raw?.trim() ?? ""
  return /^[1-9]\d{0,11}$/.test(value) ? Number(value) : null
}

/** What the browser keeps of a refusal made at [at]. */
export function refusalRecord(at: Date): string {
  return JSON.stringify({ choice: "denied", at: at.toISOString().slice(0, 10) })
}

/** Whether what the browser keeps is a refusal; nothing, a broken value and a consent to the former banner are not. */
export function isRefusal(raw: string | null): boolean {
  if (!raw) return false
  try {
    const value: unknown = JSON.parse(raw)
    return typeof value === "object" && value !== null && (value as { choice?: unknown }).choice === "denied"
  } catch {
    return false
  }
}

/** The work of the staff, and the pages whose address may carry a token from a letter. */
const NOT_COUNTED = ["/admin", "/reset-password", "/verify-email", "/unsubscribe"]

/** Whether the page at [pathname] is counted; a page that is not counted does not load the counter either. */
export function isCounted(pathname: string): boolean {
  return !NOT_COUNTED.some((section) => pathname === section || pathname.startsWith(`${section}/`))
}

/**
 * Whether the counter may run on the page at [pathname]: the site has a counter ([id]), the browser is known not to keep a refusal
 * (`undefined` while that is not known yet), and the page is counted. Metrika has no way to stop a counter that runs, so a tab where it
 * runs but may not is loaded again at its next page.
 */
export function counterAllowed(id: number | null, refused: boolean | undefined, pathname: string): boolean {
  return id !== null && refused === false && isCounted(pathname)
}

/** The address a page is sent under: the site and the path, without the query and the hash (search text, filters, tokens). */
export function pageUrlOf(origin: string, pathname: string): string {
  return `${origin}${pathname}`
}

/** The page the visitor came from: a page of this site without its query and hash, another site as the browser gave it. */
export function refererOf(referrer: string, origin: string): string | undefined {
  if (!referrer) return undefined
  try {
    const url = new URL(referrer)
    return url.origin === origin ? pageUrlOf(url.origin, url.pathname) : referrer
  } catch {
    return undefined
  }
}

/** Whether a cookie or a key of `localStorage` belongs to the counter. */
export function isMetrikaName(name: string): boolean {
  return name.startsWith("_ym")
}

/**
 * The domains a cookie of the counter may be set on for a page at [hostname]: the host and every parent but the last label (the
 * counter puts its cookies on the top domain of the site). A single label (`localhost`) and an IP address have none.
 */
export function cookieDomainsOf(hostname: string): string[] {
  if (!hostname.includes(".") || /^[\d.]+$/.test(hostname) || hostname.includes(":")) return []
  const labels = hostname.split(".")
  return labels.slice(0, -1).map((_, start) => labels.slice(start).join("."))
}
