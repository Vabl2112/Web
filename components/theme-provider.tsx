"use client"

import type { ReactNode } from "react"
import { ThemeProvider as NextThemesProvider } from "next-themes"
import { THEME_KEY } from "@/lib/theme"

/**
 * The light and the dark theme (ADR 0049). A small script at the top of the page puts the class `dark` on `<html>` before anything is
 * drawn, so a dark page never flashes white; until a person chooses, it takes the theme of the system and follows its changes. The script
 * runs because it carries the [nonce] of the answer (ADR 0055).
 */
export function ThemeProvider({ nonce, children }: { nonce?: string; children: ReactNode }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange storageKey={THEME_KEY} nonce={nonce}>
      {children}
    </NextThemesProvider>
  )
}
