"use client"

import type { ReactNode } from "react"
import { Footer } from "@/components/footer"
import { Header } from "@/components/header"
import { useSession } from "@/lib/auth/session"

/** The footer for a page that does not know the session on the server: the links to sign in show once the person is known to be a guest. */
export function SiteFooter() {
  const { isGuest } = useSession()
  return <Footer signedIn={!isGuest} />
}

/**
 * The frame of a page of the site: the header on top, the content, and the footer, which stays at the bottom of the window even when the
 * content is short. The content keeps its own `<main>` and width.
 */
export function SiteFrame({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <div className="flex-1">{children}</div>
      <SiteFooter />
    </div>
  )
}
