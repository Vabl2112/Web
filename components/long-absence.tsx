"use client"

import { useEffect } from "react"
import { api } from "@/lib/api/client"
import { feedIsAt } from "@/lib/feed"
import { hasGrownHere } from "@/lib/grown-lists"
import { hasUnsaved } from "@/lib/unsaved"
import { MINUTE_MS } from "@/lib/use-now"

/** After so long a person begins anew; an hour away is still the same visit, and nothing may move then. */
const LONG_ABSENCE_MS = 3 * 60 * MINUTE_MS

/** What is open over a page: the chat, a form, a photo. */
const WINDOWS = "[role=dialog], [role=alertdialog]"

/** A page that a letter leads to spends its link as it opens: loaded again, it would say that the link is no good. */
const hasSpentLink = () => new URLSearchParams(window.location.search).has("token")

/** Whether the site answers: a computer that has just woken up has no network for a moment, and a page loaded then is lost. */
async function isThere(): Promise<boolean> {
  try {
    return (await api.GET("/v1/meta/client-versions")).response.ok
  } catch {
    return false
  }
}

/**
 * A tab that was out of sight for hours opens its page anew when the person comes back (ADR 0087): the prices, the feed and the statistics on
 * it are of yesterday, and its code may be of the version before. What a person has begun stays as it is: something typed or not saved, an
 * open window, a list opened further than its first page.
 */
export function LongAbsence() {
  useEffect(() => {
    let seenAt = Date.now()
    let asking = false
    let wasAway = false
    let touched = false
    let typedOn: string | null = null

    const isInUse = () =>
      typedOn === window.location.pathname || hasUnsaved() || hasGrownHere() || hasSpentLink() || document.querySelector(WINDOWS) !== null
    const stay = () => {
      seenAt = Date.now()
      wasAway = false
    }

    const look = async () => {
      if (asking || document.visibilityState !== "visible") return
      // Once nobody has answered the person may have gone on with the page as it is: it must not move under their hands later.
      if (Date.now() - seenAt < LONG_ABSENCE_MS || isInUse() || (wasAway && touched)) return stay()
      wasAway = true
      touched = false
      asking = true
      const answered = await isThere()
      asking = false
      if (!answered) return
      if (isInUse()) return stay()
      // The feed is another one now and begins from its first post; any other page opens where it was.
      if (feedIsAt(window.location.pathname)) window.scrollTo({ top: 0, behavior: "instant" })
      window.location.reload()
    }

    const onLook = () => void look()
    const onTyped = () => (typedOn = window.location.pathname)
    const onTouched = () => (touched = true)
    // A tab out of sight, and a computer that sleeps, are both noticed by the time that has passed since the last look.
    const timer = setInterval(onLook, MINUTE_MS)
    document.addEventListener("visibilitychange", onLook)
    document.addEventListener("input", onTyped, true)
    for (const event of ["pointerdown", "keydown", "wheel"] as const) window.addEventListener(event, onTouched, { passive: true })
    return () => {
      clearInterval(timer)
      document.removeEventListener("visibilitychange", onLook)
      document.removeEventListener("input", onTyped, true)
      for (const event of ["pointerdown", "keydown", "wheel"] as const) window.removeEventListener(event, onTouched)
    }
  }, [])
  return null
}
