"use client"

import { createContext, useContext, useMemo, useSyncExternalStore } from "react"
import { CITY_COOKIE, CITY_KEY, type ChosenCity, cityCookie, parseCity } from "@/lib/city-memory"

/** Told when this tab changes the city; another tab tells through the `storage` event. */
const CHANGED = "egg-city-changed"

function stored(): string | null {
  try {
    return window.localStorage.getItem(CITY_KEY)
  } catch {
    return null
  }
}

/** What the cookie said when the server drew the page (ADR 0086). */
export const CityAtStart = createContext<string | null>(null)

/** Writes what is stored into the cookie for the server, when the cookie says something else: it lives for a year, or less in some browsers. */
function tellServer() {
  const next = stored()
  const told = document.cookie.split("; ").find((pair) => pair.startsWith(`${CITY_COOKIE}=`))?.slice(CITY_COOKIE.length + 1)
  if (told === (next === null ? undefined : encodeURIComponent(next))) return
  document.cookie = cityCookie(next, window.location.protocol === "https:")
}

/** Keeps the city for the next pages and visits, or forgets it. A browser that keeps nothing goes on with the addresses alone. */
export function rememberCity(city: ChosenCity | null) {
  try {
    const next = city === null ? null : JSON.stringify({ id: city.id, name: city.name })
    if (next === stored()) return
    if (next === null) window.localStorage.removeItem(CITY_KEY)
    else window.localStorage.setItem(CITY_KEY, next)
    tellServer()
    window.dispatchEvent(new Event(CHANGED))
  } catch {
    // Nothing to do: the city stays in the address of the page.
  }
}

function subscribe(onChange: () => void) {
  tellServer()
  window.addEventListener("storage", onChange)
  window.addEventListener(CHANGED, onChange)
  return () => {
    window.removeEventListener("storage", onChange)
    window.removeEventListener(CHANGED, onChange)
  }
}

/** The city the person chose last (ADR 0061). The first drawing has the one that the server knew from the cookie. */
export function useCity(): ChosenCity | null {
  const atStart = useContext(CityAtStart)
  const raw = useSyncExternalStore(subscribe, stored, () => atStart)
  return useMemo(() => parseCity(raw), [raw])
}
