"use client"

import { type MouseEvent, useEffect, useRef } from "react"
import Link from "@/components/link"
import { Button } from "@/components/ui/button"
import { plainClick } from "@/lib/plain-click"

interface MoreButtonProps {
  hasMore: boolean
  loading: boolean
  failure: string | null
  /** The address of the rest of the list, when it has one: a search engine and a new tab follow it, a click adds to the list in place. */
  href?: string
  onMore(): void
}

/** What Tab stops at: the photo of a card is a second link to the same page, out of the way of a keyboard. */
const CONTROLS = ["a[href]", "button:not([disabled])", "input", "select", "textarea"].map((one) => `${one}:not([tabindex="-1"])`).join()

/**
 * The focus goes to the first of the new cards. They stand before the button, so a person with a keyboard would have to go back through
 * all of them, and a screen reader would say nothing about them (ADR 0074). Who has moved on meanwhile stays where they are.
 */
function useFocusOnNew(loading: boolean) {
  const box = useRef<HTMLDivElement>(null)
  const asked = useRef<{ list: HTMLElement; known: Set<Element> } | null>(null)
  useEffect(() => {
    const before = asked.current
    if (loading || before === null) return
    asked.current = null
    const active = document.activeElement
    // Safari gives the focus of a click not to the link but to what stands around it, the content of the page.
    if (active !== null && !active.contains(before.list) && !box.current?.contains(active)) return
    const next = [...before.list.querySelectorAll<HTMLElement>(CONTROLS)].find((control) => !before.known.has(control) && !box.current?.contains(control))
    // The page stays where it is: the new cards have come to the place of the button.
    next?.focus({ preventScroll: true })
  }, [loading])
  const remember = () => {
    const list = box.current?.parentElement
    if (list) asked.current = { list, known: new Set(list.querySelectorAll(CONTROLS)) }
  }
  return { box, remember }
}

/** The end of a list: "Show more" while there is a next page, and the reason when loading it failed. */
export function MoreButton({ hasMore, loading, failure, href, onMore }: MoreButtonProps) {
  const { box, remember } = useFocusOnNew(loading)
  if (!hasMore && failure === null) return null
  const more = () => {
    if (loading) return
    remember()
    onMore()
  }
  const label = loading ? "Загружаем…" : "Показать ещё"
  const follow = (event: MouseEvent) => {
    if (!plainClick(event)) return
    event.preventDefault()
    more()
  }
  return (
    <div ref={box} className="flex flex-col items-center gap-2">
      {failure ? (
        <p role="alert" className="text-sm text-destructive">
          {failure}
        </p>
      ) : null}
      {hasMore && href ? (
        <Button asChild variant="outline">
          <Link href={href} aria-disabled={loading} onClick={follow}>
            {label}
          </Link>
        </Button>
      ) : null}
      {hasMore && !href ? (
        <Button variant="outline" onClick={more} aria-disabled={loading} className="aria-disabled:opacity-50">
          {label}
        </Button>
      ) : null}
    </div>
  )
}

/** The way back from the middle of a list, which «Показать ещё» opens in a new tab, to its start. */
export function ListStart({ href }: { href: string }) {
  return (
    <Link href={href} className="w-fit text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
      К началу списка
    </Link>
  )
}

export function EmptyState({ children }: { children: string }) {
  return <p className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground">{children}</p>
}
