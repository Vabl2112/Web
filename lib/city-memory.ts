import type { City } from "@/lib/catalog"

/**
 * The key of the chosen city in `localStorage` (ADR 0061). A cookie repeats it, so that the server draws the feed and the header for the city
 * from the start (ADR 0086); the lists are still told by their address.
 */
export const CITY_KEY = "egg.city"
export const CITY_COOKIE = "egg_city"

export type ChosenCity = Pick<City, "id" | "name">

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** The lists that are filtered by the city of their address: the masters, the services and goods with their categories, and the search. */
const LISTS = /^\/(search|(creators|listings)(\/category\/.+)?)$/

/** Whether the page at [pathname] is a list whose address names the city: there the address is the truth, elsewhere what is remembered. */
export function isCityList(pathname: string): boolean {
  return LISTS.test(pathname)
}

/** The city as it was stored; nothing when it is absent or was written by hand. */
export function parseCity(raw: string | null): ChosenCity | null {
  if (raw === null) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (typeof value !== "object" || value === null) return null
    const { id, name } = value as Record<string, unknown>
    return typeof id === "string" && ID.test(id) && typeof name === "string" && name !== "" ? { id, name } : null
  } catch {
    return null
  }
}

const YEAR_SECONDS = 365 * 24 * 60 * 60

/** The cookie that repeats what is [stored]; nothing stored takes it away. */
export function cityCookie(stored: string | null, secure: boolean): string {
  const attributes = `Path=/; SameSite=Lax${secure ? "; Secure" : ""}`
  return stored === null ? `${CITY_COOKIE}=; Max-Age=0; ${attributes}` : `${CITY_COOKIE}=${encodeURIComponent(stored)}; Max-Age=${YEAR_SECONDS}; ${attributes}`
}

/** The address of a list with the city a person has chosen; any other page, and a list that names a city itself, stay as they are. */
export function inCity(href: string, city: ChosenCity | null): string {
  if (city === null) return href
  const [path = "", search = ""] = href.split("?")
  if (!isCityList(path)) return href
  const params = new URLSearchParams(search)
  if (params.has("cityId")) return href
  params.set("cityId", city.id)
  params.set("cityName", city.name)
  return `${path}?${params.toString()}`
}
