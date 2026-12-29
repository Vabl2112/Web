"use client"

import { type ReactNode, useEffect } from "react"
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes"
import { THEME_COLORS, THEME_KEY } from "@/lib/theme"

/**
 * The light and the dark theme (ADR 0049). A small script at the top of the page puts the class `dark` on `<html>` before anything is
 * drawn, so a dark page never flashes white; until a person chooses, it takes the theme of the system and follows its changes. The script
 * runs because it carries the [nonce] of the answer (ADR 0055).
 */
export function ThemeProvider({ nonce, children }: { nonce?: string; children: ReactNode }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange storageKey={THEME_KEY} nonce={nonce}>
      <BarColor />
      {children}
    </NextThemesProvider>
  )
}

/**
 * The bar of a phone above the site has the colour of the page. The head of the page names it for both themes of the system; a theme chosen
 * here may be the other one, and the browser takes the first colour that fits, so the chosen one stands before them.
 */
function BarColor() {
  const { resolvedTheme } = useTheme()
  useEffect(() => {
    if (resolvedTheme !== "light" && resolvedTheme !== "dark") return
    const meta = document.createElement("meta")
    meta.name = "theme-color"
    meta.content = THEME_COLORS[resolvedTheme]
    document.head.prepend(meta)
    return () => meta.remove()
  }, [resolvedTheme])
  return null
}
