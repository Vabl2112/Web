"use client"

import { useEffect } from "react"

const QUESTION = "Изменения не сохранены. Уйти без сохранения?"

/** What the browser says about a step in its history; the types of TypeScript do not have the Navigation API yet. */
interface NavigateEvent extends Event {
  navigationType: "push" | "replace" | "reload" | "traverse"
}

/** Whether a click on [anchor] leaves this page in this tab: another tab, a file and a place on the same page leave it as it is. */
export function leavesPage(anchor: Pick<HTMLAnchorElement, "href" | "target" | "download">, event: Pick<MouseEvent, "button" | "ctrlKey" | "metaKey" | "shiftKey" | "altKey">, here: string): boolean {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return false
  if (anchor.target === "_blank" || anchor.download !== "") return false
  return anchor.href.split("#")[0] !== here.split("#")[0]
}

/**
 * While `unsaved`, leaving the page asks first: a link of the site and the button "back", with which the page stays loaded, and also the
 * closing of the tab, a reload and another site, where the browser asks in its own words.
 */
export function useUnsavedWarning(unsaved: boolean) {
  useEffect(() => {
    if (!unsaved) return
    const beforeUnload = (event: BeforeUnloadEvent) => event.preventDefault()
    // In the capture phase on the window: before the link of Next.js hears the click.
    const click = (event: MouseEvent) => {
      const anchor = event.target instanceof Element ? event.target.closest("a") : null
      if (!anchor?.href || !leavesPage(anchor, event, window.location.href) || window.confirm(QUESTION)) return
      event.preventDefault()
      event.stopPropagation()
    }
    const navigation = (window as { navigation?: EventTarget }).navigation
    const navigate = (event: Event) => {
      if ((event as NavigateEvent).navigationType === "traverse" && event.cancelable && !window.confirm(QUESTION)) event.preventDefault()
    }
    window.addEventListener("beforeunload", beforeUnload)
    window.addEventListener("click", click, true)
    navigation?.addEventListener("navigate", navigate)
    return () => {
      window.removeEventListener("beforeunload", beforeUnload)
      window.removeEventListener("click", click, true)
      navigation?.removeEventListener("navigate", navigate)
    }
  }, [unsaved])
}
