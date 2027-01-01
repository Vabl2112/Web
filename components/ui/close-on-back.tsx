"use client"

import { useEffect, useRef } from "react"

/** As much of the browser's `CloseWatcher` as is used here; TypeScript does not know it yet. */
interface Watcher {
  onclose: (() => void) | null
  destroy(): void
}

/**
 * «Назад» of a phone closes the window on top, as in an application, and the page under it stays (ADR 0085): without this it took the person
 * from a photo on the whole screen, or from a half written order, to the page before. The browser asks the watcher made last; an older one
 * that knows no watchers leaves the page as it did.
 *
 * The answer is the key Esc, so the window closes the way it always does: what is open inside it goes first, a window that is busy stays.
 * A watcher answers once, so while the window [isOpen], the next one takes its place. Gives the function that ends the watch.
 */
export function watchBack(isOpen: () => boolean): () => void {
  const { CloseWatcher } = window as { CloseWatcher?: new () => Watcher }
  if (!CloseWatcher) return () => {}
  let watcher: Watcher | null = null
  let over = false
  const watch = () => {
    if (over || !isOpen()) return
    watcher = new CloseWatcher()
    watcher.onclose = () => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }))
      // React draws the closed window first.
      setTimeout(watch)
    }
  }
  watch()
  return () => {
    over = true
    watcher?.destroy()
  }
}

/** Radix says on the window itself whether it is open; a closed list of a select lives outside of the page, and a closing window fades. */
const isOpenAround = (mark: HTMLElement | null) => mark !== null && mark.isConnected && mark.parentElement?.dataset.state !== "closed"

/** Stands right inside everything that opens over the page: windows, sheets, menus and lists. */
export function CloseOnBack() {
  const mark = useRef<HTMLSpanElement>(null)
  useEffect(() => watchBack(() => isOpenAround(mark.current)), [])
  return <span ref={mark} hidden />
}
