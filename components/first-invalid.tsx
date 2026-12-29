"use client"

import { useEffect } from "react"

const FIELDS = "input, select, textarea, button, [tabindex]"

/** The first field of [form] with a mistake: the field itself, or the first of a group such as the reasons of a complaint. */
export function firstInvalid(form: HTMLElement): HTMLElement | null {
  const wrong = form.querySelector<HTMLElement>("[aria-invalid=true]")
  return wrong === null || wrong.matches(FIELDS) ? wrong : wrong.querySelector<HTMLElement>(FIELDS)
}

/**
 * After a form was sent with mistakes the first wrong field takes the focus (ADR 0074). The mistake is said aloud as it is, but in a long
 * form it may stand above the edge of the screen, and a person with a keyboard was left at the button. One place for every form: the
 * mistakes show right after the sending, so the next frame has them; a form that has moved the focus itself is left alone.
 */
export function FirstInvalid() {
  useEffect(() => {
    const sent = (event: SubmitEvent) => {
      const form = event.target
      if (!(form instanceof HTMLFormElement)) return
      requestAnimationFrame(() => {
        const wrong = firstInvalid(form)
        if (wrong && !document.activeElement?.closest("[aria-invalid=true]")) wrong.focus()
      })
    }
    document.addEventListener("submit", sent)
    return () => document.removeEventListener("submit", sent)
  }, [])
  return null
}
