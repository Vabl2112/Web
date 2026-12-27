"use client"

import type { ReactNode } from "react"
import { useCodeReady } from "@/components/auth/early-form"

/**
 * A form of the cabinet that says what is saved already (ADR 0067). It comes together with the code of the page: drawn by the server, it
 * would stand there without its values, and the browser itself would send it, a password in the address included.
 */
export function WithCode({ children }: { children: ReactNode }) {
  return useCodeReady() ? <>{children}</> : <p className="text-sm text-muted-foreground">Загружаем…</p>
}

/**
 * A blank form above the content of a page: it keeps its place from the first HTML on and is switched off until the code arrives. Then it
 * starts anew, because what the person typed before (`useDraft`) is known only to the browser.
 */
export function EarlyPart({ children }: { children: ReactNode }) {
  const ready = useCodeReady()
  return (
    <fieldset key={ready ? "ready" : "early"} disabled={!ready} className="contents">
      {children}
    </fieldset>
  )
}
