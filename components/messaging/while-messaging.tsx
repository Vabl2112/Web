"use client"

import type { ReactNode } from "react"
import { useFeatures } from "@/lib/features"

/** What tells a person to write to a master: nothing while the messages of the site are off (ADR 0083). */
export function WhileMessaging({ children }: { children: ReactNode }) {
  return useFeatures().messaging ? children : null
}
