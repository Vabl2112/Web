"use client"

import { type ReactNode, useEffect } from "react"
import { LoadFailure } from "@/components/load-failure"
import { returnToOf, withReturnTo } from "@/lib/api/client"
import { useSession } from "@/lib/auth/session"

/**
 * The content of a private page (ADR 0061). When the API does not say who is here, the page says so and offers to ask again; it used to be
 * empty. When it says «nobody» (the session has ended, the marker of it is still there), the person goes to the login page and back.
 */
export function SessionGate({ children }: { children: ReactNode }) {
  const { hasFailed, hasEnded, refresh } = useSession()
  useEffect(() => {
    // A full load, as for every session that has ended: nothing of the person stays in the page.
    if (hasEnded) window.location.assign(withReturnTo("/login", returnToOf(window.location.pathname, window.location.search)))
  }, [hasEnded])
  if (hasFailed) return <LoadFailure message="Не получилось открыть ваш аккаунт. Проверьте интернет и попробуйте ещё раз." onRetry={refresh} />
  return <>{children}</>
}
