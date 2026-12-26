"use client"

import { usePathname } from "next/navigation"
import { useEffect, useRef, useSyncExternalStore } from "react"
import { Button } from "@/components/ui/button"
import {
  METRIKA_CHOICE_KEY,
  METRIKA_OPTIONS,
  METRIKA_SCRIPT,
  cookieDomainsOf,
  counterAllowed,
  isMetrikaName,
  isRefusal,
  pageUrlOf,
  refererOf,
  refusalRecord,
} from "@/lib/metrika"

/** The function of the counter: before its loader comes, the calls wait in `a`, and the loader takes them from there. */
type Ym = ((...args: unknown[]) => void) & { a?: unknown[][]; l?: number }

declare global {
  interface Window {
    ym?: Ym
  }
}

/** Told when this tab changes the choice; another tab tells through the `storage` event. */
const CHANGED = "egg-metrika-changed"

/** How long a page waits for its own title after the address changed: a page that loads its data gets the title a little later. */
const TITLE_WAIT_MS = 1000

/** The refusal of a browser that keeps nothing (a private window, a full storage) lives as long as the tab. */
let unkept: string | null = null

function stored(): string | null {
  try {
    return window.localStorage.getItem(METRIKA_CHOICE_KEY) ?? unkept
  } catch {
    return unkept
  }
}

/** Keeps the refusal, or takes it back. */
function storeRefusal(refused: boolean) {
  unkept = refused ? refusalRecord(new Date()) : null
  try {
    if (unkept === null) window.localStorage.removeItem(METRIKA_CHOICE_KEY)
    else window.localStorage.setItem(METRIKA_CHOICE_KEY, unkept)
  } catch {
    // The refusal stays in `unkept` until the tab is closed.
  }
  window.dispatchEvent(new Event(CHANGED))
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange)
  window.addEventListener(CHANGED, onChange)
  return () => {
    window.removeEventListener("storage", onChange)
    window.removeEventListener(CHANGED, onChange)
  }
}

const unknownOnServer = () => undefined

/** Whether this browser refused the counter; `undefined` while it is not known yet (on the server). */
function useRefused(): boolean | undefined {
  const raw = useSyncExternalStore<string | null | undefined>(subscribe, stored, unknownOnServer)
  return raw === undefined ? undefined : isRefusal(raw)
}

/** Puts the loader of the counter on the page once and starts the counter. */
function start(id: number) {
  if (window.ym) return
  const ym: Ym = (...args) => {
    ;(ym.a ??= []).push(args)
  }
  ym.l = Date.now()
  window.ym = ym
  const script = document.createElement("script")
  script.async = true
  script.src = METRIKA_SCRIPT
  document.head.appendChild(script)
  ym(id, "init", { ...METRIKA_OPTIONS })
}

/**
 * Calls [send] once the new page has its title: at once if the title already differs from [before] (or there was no page before),
 * otherwise when the title changes or after [TITLE_WAIT_MS], since two pages may share a title. Between two pages the old title is taken
 * away before the new one is put, so an empty title is no title yet. The returned function sends at once
 * what still waits, so a page left early is still counted.
 */
function afterTitle(before: string | undefined, send: () => void): () => void {
  let waiting = true
  const isNew = () => document.title !== "" && document.title !== before
  const observer = new MutationObserver(() => {
    if (isNew()) fire()
  })
  const timer = window.setTimeout(() => fire(), TITLE_WAIT_MS)
  function fire() {
    if (!waiting) return
    waiting = false
    observer.disconnect()
    window.clearTimeout(timer)
    send()
  }
  if (before === undefined || isNew()) fire()
  else observer.observe(document.head, { subtree: true, childList: true, characterData: true })
  return fire
}

/**
 * Yandex Metrika (ADR 0033), on every page when the site has a counter ([id]). The terms of the site and /privacy tell of it, and nobody
 * is asked on the page (ADR 0060); who refused on /privacy loads nothing of it. Each counted page is sent with `hit`: its address without
 * the query and the hash, its title and the page before it.
 *
 * A counter that runs cannot be stopped: when the visitor refuses in another tab, or this tab goes to a page that is not counted, the
 * counter of this tab sends no more pages, and the next page of the tab is loaded again, without it.
 */
export function Metrika({ id }: { id: number | null }) {
  const refused = useRefused()
  const pathname = usePathname()
  const previous = useRef<{ url: string; title: string } | null>(null)
  const shown = useRef<string | null>(null)
  useEffect(() => {
    if (id === null || !pathname || !counterAllowed(id, refused, pathname)) return
    const url = pageUrlOf(window.location.origin, pathname)
    const before = previous.current
    if (before?.url === url) return
    start(id)
    return afterTitle(before?.title, () => {
      const title = document.title
      previous.current = { url, title }
      window.ym?.(id, "hit", url, { title, referer: before?.url ?? refererOf(document.referrer, window.location.origin) })
    })
  }, [id, refused, pathname])
  useEffect(() => {
    const before = shown.current
    shown.current = pathname
    if (!pathname || before === null || before === pathname || window.ym === undefined || refused === undefined) return
    if (!counterAllowed(id, refused, pathname)) window.location.reload()
  }, [id, refused, pathname])
  useEffect(() => {
    // After a refusal every page deletes what a counter left: the one of another tab, or of the page just left, may write again.
    if (refused) forget()
  }, [refused])
  return null
}

/** Deletes the cookies and the keys of `localStorage` that the counter left on this site. */
function forget() {
  const domains = cookieDomainsOf(window.location.hostname)
  for (const pair of document.cookie.split(";")) {
    const name = pair.split("=")[0].trim()
    if (!isMetrikaName(name)) continue
    document.cookie = `${name}=; Max-Age=0; path=/`
    for (const domain of domains) document.cookie = `${name}=; Max-Age=0; path=/; domain=${domain}`
  }
  try {
    for (const key of Object.keys(window.localStorage)) if (isMetrikaName(key)) window.localStorage.removeItem(key)
  } catch {
    // A browser that keeps nothing has nothing to delete.
  }
}

/** Refuses the counter: what it left is deleted, and a page that runs it is loaded again without it. */
function refuse() {
  const running = window.ym !== undefined
  storeRefusal(true)
  forget()
  if (running) window.location.reload()
}

/** The switch on /privacy: whether Metrika counts this browser, and the button that changes it. */
export function MetrikaSettings({ id }: { id: number | null }) {
  const refused = useRefused()
  if (id === null) return <p>Сейчас Метрика на сайте не подключена.</p>
  if (refused === undefined) return null
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border p-4">
      <p role="status">{refused ? "В этом браузере Метрика отключена." : "В этом браузере Метрика включена."}</p>
      <Button type="button" variant="outline" size="sm" onClick={refused ? () => storeRefusal(false) : refuse}>
        {refused ? "Включить Метрику" : "Отключить Метрику"}
      </Button>
    </div>
  )
}
