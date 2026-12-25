import { isOurs, reportFromBrowser } from "@/lib/client-errors"
import { pageOpened } from "@/lib/grown-lists"
import { navigationStarted } from "@/lib/navigation"

// Runs before React does, so an error of the very first script is heard too (ADR 0055).
function heard(error: unknown) {
  if (isOurs(error, window.location.origin)) reportFromBrowser("SCRIPT", error)
}
window.addEventListener("error", (event) => heard(event.error))
window.addEventListener("unhandledrejection", (event) => heard(event.reason))

/** Next calls it when the router sets out for another page, whatever has sent it: a link, a filter or the code of a form. */
export function onRouterTransitionStart(url: string, how: "push" | "replace" | "traverse") {
  pageOpened(how)
  navigationStarted(url, window.location.href)
}
