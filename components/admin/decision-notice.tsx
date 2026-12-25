"use client"

import { type ReactNode, createContext, useContext, useState } from "react"
import Link from "@/components/link"
import { usePathname } from "next/navigation"
import { Alert, AlertDescription } from "@/components/ui/alert"

export interface DecisionNotice {
  /** What was decided: "Витрина «…» одобрена." */
  text: string
  /** The card of the showcase it was decided about. */
  href: string
  /** The page that opens after the decision; the notice is shown only there. */
  shownAt: string
}

const NoticeContext = createContext<(notice: DecisionNotice) => void>(() => {})

/** Leaves a line about the decision for the page that opens after it. */
export const useDecisionNotice = () => useContext(NoticeContext)

/**
 * After a decision the next showcase opens at once (ADR 0042), so what happened to the previous one is said above it. The line goes away
 * with the page it was left for.
 */
export function DecisionNotices({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const [notice, setNotice] = useState<DecisionNotice | null>(null)
  const [seen, setSeen] = useState(pathname)
  if (seen !== pathname) {
    setSeen(pathname)
    if (notice && notice.shownAt !== pathname) setNotice(null)
  }
  const shown = notice?.shownAt === pathname ? notice : null
  return (
    <NoticeContext.Provider value={setNotice}>
      {/* Always in the page, so that a screen reader hears the line when it comes; without a line it takes no place. */}
      <div role="status" className={shown ? undefined : "sr-only"}>
        {shown ? (
          <Alert role="presentation">
            <AlertDescription className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>{shown.text}</span>
              <Link href={shown.href} className="underline underline-offset-4">
                Открыть её карточку
              </Link>
            </AlertDescription>
          </Alert>
        ) : null}
      </div>
      {children}
    </NoticeContext.Provider>
  )
}
