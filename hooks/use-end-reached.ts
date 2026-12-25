import { type RefObject, useEffect, useRef } from "react"

/**
 * Calls [onReach] when the element with the returned ref comes near the view, for a list that goes on by itself; the list keeps a button
 * too, for a keyboard and after a failure. [scroller] is the box that scrolls; the window without it.
 */
export function useEndReached<E extends HTMLElement>(enabled: boolean, onReach: () => void, margin: string, scroller?: RefObject<HTMLElement | null>) {
  const end = useRef<E>(null)
  useEffect(() => {
    const node = end.current
    if (!enabled || !node || typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) onReach()
      },
      { root: scroller?.current ?? null, rootMargin: margin },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [enabled, margin, onReach, scroller])
  return end
}
