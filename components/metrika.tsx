"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useSyncExternalStore } from "react"
import { Button } from "@/components/ui/button"
import {
  CHOICE,
  EARLY_BANNER,
  METRIKA_CHOICE_KEY,
  METRIKA_OPTIONS,
  METRIKA_SCRIPT,
  type MetrikaChoice,
  choiceRecord,
  cookieDomainsOf,
  counterAllowed,
  earlyScript,
  isMetrikaName,
  pageUrlOf,
  parseChoice,
  refererOf,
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

/** The choice of a browser that keeps nothing (a private window, a full storage) lives as long as the tab. */
let unkept: string | null = null

function stored(): string | null {
  try {
    return window.localStorage.getItem(METRIKA_CHOICE_KEY) ?? unkept
  } catch {
    return unkept
  }
}

function storeChoice(choice: MetrikaChoice) {
  unkept = choiceRecord(choice, new Date())
  try {
    window.localStorage.setItem(METRIKA_CHOICE_KEY, unkept)
  } catch {
    // The choice stays in `unkept` until the tab is closed.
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

/** The server does not know the choice: it draws the banner, and a script before it hides it at once if this browser has chosen. */
const unknownOnServer = () => undefined

/** The choice of this browser: `undefined` while it is not known yet (on the server), `null` when nothing was chosen. */
function useChoice(): MetrikaChoice | null | undefined {
  const raw = useSyncExternalStore<string | null | undefined>(subscribe, stored, unknownOnServer)
  return raw === undefined ? undefined : parseChoice(raw)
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
 * otherwise when the title changes or after [TITLE_WAIT_MS], since two pages may share a title. The returned function sends at once
 * what still waits, so a page left early is still counted.
 */
function afterTitle(before: string | undefined, send: () => void): () => void {
  let waiting = true
  const observer = new MutationObserver(() => {
    if (document.title !== before) fire()
  })
  const timer = window.setTimeout(() => fire(), TITLE_WAIT_MS)
  function fire() {
    if (!waiting) return
    waiting = false
    observer.disconnect()
    window.clearTimeout(timer)
    send()
  }
  if (before === undefined || document.title !== before) fire()
  else observer.observe(document.head, { subtree: true, childList: true, characterData: true })
  return fire
}

/**
 * Yandex Metrika (ADR 0033), on every page when the site has a counter ([id]). Until the visitor chooses, a banner asks, and nothing
 * of the counter is loaded; after «Отказаться» nothing is loaded either. After «Разрешить» each counted page is sent with `hit`: its
 * address without the query and the hash, its title and the page before it.
 *
 * The banner is in the HTML of the server (ADR 0051): on a slow phone it was the last large thing to appear. The early one is replaced by
 * the same banner of the browser, or by nothing, as soon as the choice is read.
 *
 * A counter that runs cannot be stopped: when the visitor withdraws in another tab, or this tab goes to a page that is not counted, the
 * counter of this tab sends no more pages, and the next page of the tab is loaded again, without it.
 */
export function Metrika({ id, nonce }: { id: number | null; nonce?: string }) {
  const choice = useChoice()
  const pathname = usePathname()
  const previous = useRef<{ url: string; title: string } | null>(null)
  const shown = useRef<string | null>(null)
  useEffect(() => {
    if (id === null || !pathname || !counterAllowed(id, choice, pathname)) return
    const url = pageUrlOf(window.location.origin, pathname)
    const before = previous.current
    if (before?.url === url) return
    start(id)
    return afterTitle(before?.title, () => {
      const title = document.title
      previous.current = { url, title }
      window.ym?.(id, "hit", url, { title, referer: before?.url ?? refererOf(document.referrer, window.location.origin) })
    })
  }, [id, choice, pathname])
  useEffect(() => {
    const before = shown.current
    shown.current = pathname
    if (!pathname || before === null || before === pathname || window.ym === undefined || choice === undefined) return
    if (!counterAllowed(id, choice, pathname)) window.location.reload()
  }, [id, choice, pathname])
  useEffect(() => {
    // After a refusal every page deletes what a counter left: the one of another tab, or of the page just left, may write again.
    if (choice === "denied") forget()
  }, [choice])
  if (id === null || (choice !== null && choice !== undefined)) return null
  const early = choice === undefined
  const banner = (
    <section
      aria-label="Яндекс Метрика"
      // Not a part of any page: a search must not quote it under a link.
      data-nosnippet=""
      {...(early ? { [EARLY_BANNER]: "" } : {})}
      className="fixed inset-x-4 bottom-4 z-50 flex flex-col gap-3 rounded-xl border bg-background p-4 shadow-lg sm:left-auto sm:max-w-sm"
    >
      <p className="text-sm">
        <strong>Яндекс Метрика.</strong> Разрешите посчитать ваше посещение: Метрика поставит cookie и передаст Яндексу адреса страниц и
        сведения о браузере и устройстве. Без вашего согласия она не включается.{" "}
        <Link href="/privacy#metrika" className="underline underline-offset-4">
          Подробнее
        </Link>
      </p>
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="sm" {...{ [CHOICE]: "granted" }} onClick={() => storeChoice("granted")}>
          Разрешить
        </Button>
        <Button type="button" variant="outline" size="sm" {...{ [CHOICE]: "denied" }} onClick={() => storeChoice("denied")}>
          Отказаться
        </Button>
      </div>
    </section>
  )
  return (
    <>
      {/* A browser hides the nonce from the scripts of the page, so React would see another value than the server wrote. */}
      {early ? <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: earlyScript() }} /> : null}
      {banner}
    </>
  )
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

/** Withdraws the consent: what the counter left is deleted, and a page that runs it is loaded again without it. */
function withdraw() {
  const running = window.ym !== undefined
  storeChoice("denied")
  forget()
  if (running) window.location.reload()
}

/** The choice on /privacy (ADR 0033): what is chosen now, and the button that changes it. */
export function MetrikaSettings({ id }: { id: number | null }) {
  const choice = useChoice()
  if (id === null) return <p>Сейчас Метрика на сайте не подключена.</p>
  if (choice === undefined) return null
  const now = choice === "granted" ? "Сейчас Метрика разрешена." : choice === "denied" ? "Сейчас Метрика запрещена." : "Вы ещё не выбрали."
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border p-4">
      <p>{now}</p>
      {choice === "granted" ? (
        <Button type="button" variant="outline" size="sm" onClick={withdraw}>
          Запретить Метрику
        </Button>
      ) : (
        <Button type="button" variant="outline" size="sm" onClick={() => storeChoice("granted")}>
          Разрешить Метрику
        </Button>
      )}
    </div>
  )
}
