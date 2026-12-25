import { type FocusEvent, useRef } from "react"
import { CONTENT_ID } from "@/lib/content"

/** Where the focus goes when a window closes: what opened it; the button of the menu when it was an item; the content when it is gone. */
export function placeAfterClosing(opener: HTMLElement | null): HTMLElement | null {
  if (opener === null) return null
  const menu = opener.closest("[role=menu]")
  const button = menu ? document.getElementById(menu.getAttribute("aria-labelledby") ?? "") : opener
  return button?.isConnected && !button.hasAttribute("disabled") ? button : document.getElementById(CONTENT_ID)
}

interface CloseHandler {
  onCloseAutoFocus?: (event: Event) => void
}

/**
 * Gives the focus back when a window closes (ADR 0061). Radix returns it to the trigger only, and most of our windows open from the state of
 * a page, from an item of a menu or after an answer of the server: a person with a keyboard was left at the top of the page.
 */
export function useReturnFocus({ onCloseAutoFocus }: CloseHandler) {
  const opener = useRef<HTMLElement | null>(null)
  return {
    onFocusCapture: (event: FocusEvent<HTMLElement>) => {
      const from = event.relatedTarget
      if (opener.current === null && from instanceof HTMLElement && !event.currentTarget.contains(from)) opener.current = from
    },
    onCloseAutoFocus: (event: Event) => {
      const place = placeAfterClosing(opener.current)
      opener.current = null
      onCloseAutoFocus?.(event)
      if (event.defaultPrevented || place === null) return
      event.preventDefault()
      place.focus()
    },
  }
}
