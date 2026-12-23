"use client"

import type { ReactNode } from "react"
import { ThemeProvider as NextThemesProvider } from "next-themes"
import { THEME_KEY } from "@/lib/theme"

/**
 * The light and the dark theme (ADR 0049). A small script at the top of the page puts the class `dark` on `<html>` before anything is
 * drawn, so a dark page never flashes white; until a person chooses, it takes the theme of the system and follows its changes.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange storageKey={THEME_KEY}>
      {children}
    </NextThemesProvider>
  )
}
