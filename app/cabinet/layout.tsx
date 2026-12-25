import type { ReactNode } from "react"
import type { Metadata } from "next"
import { CabinetNav } from "@/components/cabinet/cabinet-nav"
import { SessionGate } from "@/components/session-gate"
import { SiteFrame } from "@/components/site-frame"

// The cabinet is private: no search engine needs it. `proxy.ts` sends a guest to the login page before this renders.
export const metadata: Metadata = { title: "Кабинет — EGG", robots: { index: false } }

export default function CabinetLayout({ children }: { children: ReactNode }) {
  return (
    <SiteFrame>
      {/* The page is as high as the window from the start: what is loaded grows into it, and the footer is not pushed down before one's eyes. */}
      <main className="mx-auto min-h-dvh max-w-6xl px-4 py-5 sm:py-8">
        <h1 className="text-2xl font-bold sm:text-3xl">Кабинет</h1>
        {/* A side menu on a wide screen, a button that opens it on a narrow one. */}
        <div className="mt-4 flex flex-col gap-6 sm:mt-6 lg:flex-row lg:items-start lg:gap-10">
          <CabinetNav />
          <div className="flex min-w-0 flex-1 flex-col gap-6">
            <SessionGate>{children}</SessionGate>
          </div>
        </div>
      </main>
    </SiteFrame>
  )
}
