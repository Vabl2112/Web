"use client"

import type { ReactNode } from "react"
import { useKnownFeatures } from "@/lib/features"

/** The pages of the board while it is on; a word that it is off, and only once that is known. */
export function TendersGate({ children }: { children: ReactNode }) {
  const features = useKnownFeatures()
  if (features === undefined) return <p className="text-sm text-muted-foreground">Загружаем…</p>
  if (!features.tenders) return <p className="text-sm text-muted-foreground">Биржа пока недоступна.</p>
  return <>{children}</>
}
