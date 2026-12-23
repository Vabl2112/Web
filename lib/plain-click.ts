import type { MouseEvent } from "react"

/** A plain click: a click with a modifier or another button keeps what a link does (a new tab, a new window). */
export function plainClick(event: Pick<MouseEvent, "button" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey">): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
}
