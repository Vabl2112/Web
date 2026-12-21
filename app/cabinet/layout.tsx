import type { ReactNode } from "react"
import type { Metadata } from "next"
import { CabinetNav } from "@/components/cabinet/cabinet-nav"
import { SiteFrame } from "@/components/site-frame"

// The cabinet is private: no search engine needs it. `proxy.ts` sends a guest to the login page before this renders.
export const metadata: Metadata = { title: "Кабинет — EGG", robots: { index: false } }

export default function CabinetLayout({ children }: { children: ReactNode }) {
  return (
    <SiteFrame>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <h1 className="text-3xl font-bold">Кабинет</h1>
        {/* A side menu on a wide screen, a row of tabs over the page on a narrow one. */}
        <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-10">
          <CabinetNav />
          <div className="flex min-w-0 flex-1 flex-col gap-6">{children}</div>
        </div>
      </main>
    </SiteFrame>
  )
}
