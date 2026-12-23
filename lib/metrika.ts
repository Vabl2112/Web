/**
 * Yandex Metrika with the consent of the visitor (ADR 0033): how the browser keeps the choice, which pages are counted and under what
 * address. The counter and its banner are `components/metrika.tsx`. Nothing here may import a module of the app: the Playwright config
 * imports this file too.
 */

/** The key of the choice in `localStorage`. */
export const METRIKA_CHOICE_KEY = "egg.metrika"

/** The version of the text of the banner and of the section of /privacy: a choice made for another version is asked again. */
export const METRIKA_CONSENT_VERSION = "metrika-2026-12"

/** The loader of the counter. */
export const METRIKA_SCRIPT = "https://mc.yandex.ru/metrika/tag.js"

/**
 * The options of `ym(id, "init", ...)`. The site changes pages without loading them, so the counter sends nothing by itself (`defer`)
 * and each page is sent with `hit`. Webvisor records the screen and what is typed: it stays off. The maps of clicks stay off too: Metrika
 * shows them over the page in a frame, and the site may not be framed (`X-Frame-Options: DENY`), so nobody could see those clicks.
 */
export const METRIKA_OPTIONS = { defer: true, clickmap: false, trackLinks: true, accurateTrackBounce: true, webvisor: false } as const

export type MetrikaChoice = "granted" | "denied"

/** The number of the counter from `EGG_METRIKA_ID`: digits only; anything else (nothing, a typo) means that there is no counter. */
export function metrikaIdOf(raw: string | undefined): number | null {
  const value = raw?.trim() ?? ""
  return /^[1-9]\d{0,11}$/.test(value) ? Number(value) : null
}

/** What the browser keeps of a choice made at [at]. */
export function choiceRecord(choice: MetrikaChoice, at: Date): string {
  return JSON.stringify({ choice, version: METRIKA_CONSENT_VERSION, at: at.toISOString().slice(0, 10) })
}

/** The choice that the browser keeps; nothing, a broken value and a choice for another version of the text read as "not chosen". */
export function parseChoice(raw: string | null): MetrikaChoice | null {
  if (!raw) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (typeof value !== "object" || value === null) return null
    const { choice, version } = value as { choice?: unknown; version?: unknown }
    if (version !== METRIKA_CONSENT_VERSION) return null
    return choice === "granted" || choice === "denied" ? choice : null
  } catch {
    return null
  }
}

/** The attributes the early banner and its script know each other by; `app/globals.css` hides the banner with them. */
export const EARLY_BANNER = "data-metrika-early"
export const CHOSEN = "data-metrika-chosen"
export const CHOICE = "data-metrika-choice"

/**
 * The script before the banner that the server draws (ADR 0051): it hides the banner before the first paint when this browser has chosen
 * already, and keeps a choice pressed before the code of the page has come. It reads and writes the same record as `parseChoice` and
 * `choiceRecord`; nothing of the counter is loaded here.
 */
export function earlyScript(): string {
  const [key, version] = [METRIKA_CHOICE_KEY, METRIKA_CONSENT_VERSION].map((value) => JSON.stringify(value))
  return `(function(){var k=${key},v=${version},r=document.documentElement;function hide(){r.setAttribute("${CHOSEN}","")}try{var c=JSON.parse(localStorage.getItem(k));if(c&&c.version===v&&(c.choice==="granted"||c.choice==="denied"))hide()}catch(e){}document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[${EARLY_BANNER}] [${CHOICE}]");if(!b)return;try{localStorage.setItem(k,JSON.stringify({choice:b.getAttribute("${CHOICE}"),version:v,at:new Date().toISOString().slice(0,10)}));hide()}catch(e){}})})()`
}

/** The work of the staff, and the pages whose address may carry a token from a letter. */
const NOT_COUNTED = ["/admin", "/reset-password", "/verify-email", "/unsubscribe"]

/** Whether the page at [pathname] is counted; a page that is not counted does not load the counter either. */
export function isCounted(pathname: string): boolean {
  return !NOT_COUNTED.some((section) => pathname === section || pathname.startsWith(`${section}/`))
}

/**
 * Whether the counter may run on the page at [pathname]: the site has a counter ([id]), the visitor allowed it, and the page is counted.
 * Metrika has no way to stop a counter that runs, so a tab where it runs but may not is loaded again at its next page.
 */
export function counterAllowed(id: number | null, choice: MetrikaChoice | null | undefined, pathname: string): boolean {
  return id !== null && choice === "granted" && isCounted(pathname)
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
