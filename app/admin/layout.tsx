import type { ReactNode } from "react"
import type { Metadata } from "next"
import { AdminNav } from "@/components/admin/admin-nav"
import { DecisionNotices } from "@/components/admin/decision-notice"
import { Header } from "@/components/header"
import { SessionGate } from "@/components/session-gate"
import { CONTENT_TARGET } from "@/lib/content"

// Private: `proxy.ts` sends a guest to the login page, and the API decides who is an administrator; no search engine needs it.
export const metadata: Metadata = { title: "Администрирование — EGG", robots: { index: false } }

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main {...CONTENT_TARGET} className="mx-auto flex max-w-5xl scroll-mt-16 flex-col gap-6 px-4 py-8 outline-none">
        <AdminNav />
        <SessionGate>
          <DecisionNotices>{children}</DecisionNotices>
        </SessionGate>
      </main>
    </div>
  )
}
