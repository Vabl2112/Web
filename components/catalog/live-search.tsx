"use client"

import { useEffect, useEffectEvent, useRef } from "react"
import { useRouter } from "next/navigation"
import { SearchForm } from "@/components/catalog/filters"
import { type CatalogQuery, catalogHref } from "@/lib/catalog"

const PAUSE_MS = 350

interface LiveSearchProps {
  basePath: string
  query: CatalogQuery
  placeholder: string
  /** The field takes the focus when the page opens: for the page whose only matter is the search. */
  focused?: boolean
}

/**
 * The search of a catalog page that filters while the person types, as in the first prototype: a pause after the last key, then the address
 * of the page changes (`q` in the query) and the list is read again. Enter still sends the plain form, so it works without scripts too.
 */
export function LiveSearch({ basePath, query, placeholder, focused = false }: LiveSearchProps) {
  const router = useRouter()
  const field = useRef<HTMLInputElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const change = (text: string) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => router.replace(catalogHref(basePath, { ...query, q: text.trim() === "" ? undefined : text.trim() }), { scroll: false }), PAUSE_MS)
  }

  // What was typed before our code arrived came without an event.
  const applyTyped = useEffectEvent(() => {
    const typed = field.current?.value ?? ""
    if (typed.trim() !== (query.q ?? "").trim()) change(typed)
  })
  const takeFocus = useEffectEvent(() => {
    if (focused) field.current?.focus({ preventScroll: true })
  })
  useEffect(() => {
    takeFocus()
    applyTyped()
    return () => clearTimeout(timer.current)
  }, [])

  return <SearchForm section={basePath} query={query} placeholder={placeholder} field={field} onTextChange={change} />
}
