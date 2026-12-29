"use client"

import { useEffect, useEffectEvent, useRef } from "react"
import { useRouter } from "next/navigation"
import { HiddenFilters } from "@/components/catalog/filters"
import { Input } from "@/components/ui/input"
import { type CatalogQuery, catalogHref, catalogPath } from "@/lib/catalog"

/** The pause after the last key before the price is applied: a little longer than the search, since a price is typed in two fields. */
const PAUSE_MS = 600

const roublesOf = (text: string): number | undefined => {
  const value = Number(text.trim())
  return text.trim() === "" || !Number.isFinite(value) || value < 0 ? undefined : Math.floor(value)
}

const typedIn = (form: HTMLFormElement | null) => {
  if (!form) return null
  const valueOf = (name: string) => roublesOf((form.elements.namedItem(name) as HTMLInputElement).value)
  return { priceMin: valueOf("priceMin"), priceMax: valueOf("priceMax") }
}

/**
 * The bounds of the price in roubles, applied the way every other filter is, without a button to press: after a pause in typing, at
 * once on Enter or when the person leaves a field. It is still a plain `GET` form that keeps every other filter and has a submit button
 * for a screen reader, so it works without scripts too.
 */
export function PriceFilter({ basePath, query }: { basePath: string; query: CatalogQuery }) {
  const router = useRouter()
  const form = useRef<HTMLFormElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const started = useRef(false)

  const apply = () => {
    clearTimeout(timer.current)
    const typed = typedIn(form.current)
    if (!typed || (typed.priceMin === query.priceMin && typed.priceMax === query.priceMax)) return
    router.replace(catalogHref(basePath, { ...query, ...typed }), { scroll: false })
  }
  const later = () => {
    clearTimeout(timer.current)
    timer.current = setTimeout(apply, PAUSE_MS)
  }

  // What was typed before our code arrived came without an event; `apply` leaves the address alone when nothing was.
  const applyTyped = useEffectEvent(later)
  useEffect(() => () => clearTimeout(timer.current), [])
  // The price left the address another way (its chip, the reset): the fields follow it, unless the person is typing in one.
  useEffect(() => {
    if (!started.current) {
      started.current = true
      return applyTyped()
    }
    const fields = form.current?.elements
    if (!fields) return
    for (const [name, value] of [["priceMin", query.priceMin], ["priceMax", query.priceMax]] as const) {
      const input = fields.namedItem(name) as HTMLInputElement
      if (input !== document.activeElement) input.value = value === undefined ? "" : String(value)
    }
  }, [query.priceMin, query.priceMax])

  return (
    <form
      ref={form}
      action={catalogPath(basePath, query)}
      method="get"
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        apply()
      }}
    >
      <HiddenFilters section={basePath} query={{ ...query, priceMin: undefined, priceMax: undefined }} />
      <div className="flex items-center gap-2">
        <Input
          type="number"
          name="priceMin"
          min={0}
          step={1}
          inputMode="numeric"
          placeholder="от"
          aria-label="Цена от, ₽"
          defaultValue={query.priceMin}
          onChange={later}
          onBlur={apply}
        />
        <span aria-hidden className="text-muted-foreground">
          –
        </span>
        <Input
          type="number"
          name="priceMax"
          min={0}
          step={1}
          inputMode="numeric"
          placeholder="до"
          aria-label="Цена до, ₽"
          defaultValue={query.priceMax}
          onChange={later}
          onBlur={apply}
        />
      </div>
      {/* A plain button, as the one of the search: a screen reader and a browser without scripts send the form with it. */}
      <button type="submit" tabIndex={-1} className="sr-only">
        Применить цену
      </button>
      <p className="text-xs text-muted-foreground">С ценой «по договорённости» в подборку не попадает.</p>
    </form>
  )
}
