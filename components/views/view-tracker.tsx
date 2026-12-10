"use client"

import { useEffect, useRef } from "react"
import { api } from "@/lib/api/client"
import { VIEW_SOURCE_ATTRIBUTE, ViewMemory, type ViewInput, type ViewSubject, markedSource, sourceOfPage } from "@/lib/views"

/** One memory per tab: it lives as long as the page is not reloaded. */
const memory = new ViewMemory()

/** Tells the server what a person saw (ADR 0032). A failure changes nothing for the person, so it is not shown. */
function report(input: ViewInput) {
  if (!memory.firstTime(input)) return
  api.POST("/v1/views", { body: input }).catch(() => undefined)
}

function pageSource(): ReturnType<typeof sourceOfPage> {
  return sourceOfPage(window.location.pathname, window.location.search)
}

/**
 * Remembers where each link of this site was followed from, so the page it opens knows its source: a rail of suggestions marks its
 * links, otherwise the page the link stands on decides. Stands once in the root layout.
 */
export function ViewTracker() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      // A link opened in another tab or window starts a memory of its own there: this tab does not go anywhere.
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = (event.target as Element | null)?.closest?.("a[href]")
      if (!(link instanceof HTMLAnchorElement)) return
      const target = new URL(link.href, window.location.href)
      if (target.origin !== window.location.origin || target.pathname === window.location.pathname) return
      const marked = markedSource(link.closest(`[${VIEW_SOURCE_ATTRIBUTE}]`)?.getAttribute(VIEW_SOURCE_ATTRIBUTE))
      memory.leave(target.pathname, marked ?? pageSource())
    }
    // The capture phase: the router of Next changes the page in its own handler of the click, after this one.
    document.addEventListener("click", onClick, true)
    return () => document.removeEventListener("click", onClick, true)
  }, [])
  return null
}

/** Reports that a showcase or a listing was opened, with the source of the link that opened it. Renders nothing. */
export function ViewBeacon({ subject, id }: { subject: Exclude<ViewSubject, "POST">; id: string }) {
  useEffect(() => {
    report({ subject, id, source: memory.arrive(window.location.pathname), event: "VIEW" })
  }, [subject, id])
  return null
}

/** Reports a press of «Написать» about a showcase or a listing; the source is the one the page was opened with. */
export function reportWrite(subject: Exclude<ViewSubject, "POST">, id: string) {
  report({ subject, id, source: memory.arrivalOf(window.location.pathname) ?? pageSource(), event: "WRITE" })
}

/** The share of a post, or of the screen for a post taller than the screen, that makes it seen. */
const SEEN_SHARE = 0.5

/** A post counts as seen when half of it, or half of the screen, has shown it; the returned ref goes on the post. */
export function usePostImpression<T extends Element>(postId: string) {
  const ref = useRef<T>(null)
  useEffect(() => {
    const node = ref.current
    if (!node || typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver(
      (entries) => {
        const seen = entries.some(
          (entry) => entry.intersectionRatio >= SEEN_SHARE || entry.intersectionRect.height >= window.innerHeight * SEEN_SHARE,
        )
        if (!seen) return
        observer.disconnect()
        report({ subject: "POST", id: postId, source: pageSource(), event: "VIEW" })
      },
      { threshold: [0, 0.1, 0.25, SEEN_SHARE] },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [postId])
  return ref
}
