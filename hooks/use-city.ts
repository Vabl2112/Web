"use client"

import { useMemo, useSyncExternalStore } from "react"
import { CITY_KEY, type ChosenCity, parseCity } from "@/lib/city-memory"

/** Told when this tab changes the city; another tab tells through the `storage` event. */
const CHANGED = "egg-city-changed"

function stored(): string | null {
  try {
    return window.localStorage.getItem(CITY_KEY)
  } catch {
    return null
  }
}

/** Keeps the city for the next pages and visits, or forgets it. A browser that keeps nothing goes on with the addresses alone. */
export function rememberCity(city: ChosenCity | null) {
  try {
    const next = city === null ? null : JSON.stringify({ id: city.id, name: city.name })
    if (next === stored()) return
    if (next === null) window.localStorage.removeItem(CITY_KEY)
    else window.localStorage.setItem(CITY_KEY, next)
    window.dispatchEvent(new Event(CHANGED))
  } catch {
    // Nothing to do: the city stays in the address of the page.
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange)
  window.addEventListener(CHANGED, onChange)
  return () => {
    window.removeEventListener("storage", onChange)
    window.removeEventListener(CHANGED, onChange)
  }
}

const nothingOnServer = () => null

/** The city the person chose last (ADR 0061); the server does not know it, so the first drawing is without one. */
export function useCity(): ChosenCity | null {
  const raw = useSyncExternalStore(subscribe, stored, nothingOnServer)
  return useMemo(() => parseCity(raw), [raw])
}
