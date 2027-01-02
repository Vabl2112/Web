"use client"

import { useEffect } from "react"
import { LONGEST_WAIT_MS } from "@/lib/navigation"

const QUESTION = "Изменения не сохранены. Уйти без сохранения?"

/** How many parts of the page hold something that is not saved. */
let unsavedParts = 0

/** Whether leaving the page now would ask first. */
export const hasUnsaved = () => unsavedParts > 0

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
 * closing of the tab, a reload and another site, where the browser asks in its own words. It asks once: after a new version of the site has
 * come out, and while the server is away, a link of the site loads its page anew, and the browser would ask after us (ADR 0087).
 */
export function useUnsavedWarning(unsaved: boolean) {
  useEffect(() => {
    if (!unsaved) return
    unsavedParts += 1
    let agreed: ReturnType<typeof setTimeout> | undefined
    const mayLeave = () => {
      if (!window.confirm(QUESTION)) return false
      clearTimeout(agreed)
      // The page has not left by then: it is asked about again.
      agreed = setTimeout(() => (agreed = undefined), LONGEST_WAIT_MS)
      return true
    }
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (agreed === undefined) event.preventDefault()
    }
    // In the capture phase on the window: before the link of Next.js hears the click.
    const click = (event: MouseEvent) => {
      const anchor = event.target instanceof Element ? event.target.closest("a") : null
      if (!anchor?.href || !leavesPage(anchor, event, window.location.href) || mayLeave()) return
      event.preventDefault()
      event.stopPropagation()
    }
    const navigation = (window as { navigation?: EventTarget }).navigation
    const navigate = (event: Event) => {
      if ((event as NavigateEvent).navigationType === "traverse" && event.cancelable && !mayLeave()) event.preventDefault()
    }
    window.addEventListener("beforeunload", beforeUnload)
    window.addEventListener("click", click, true)
    navigation?.addEventListener("navigate", navigate)
    return () => {
      unsavedParts -= 1
      clearTimeout(agreed)
      window.removeEventListener("beforeunload", beforeUnload)
      window.removeEventListener("click", click, true)
      navigation?.removeEventListener("navigate", navigate)
    }
  }, [unsaved])
}
