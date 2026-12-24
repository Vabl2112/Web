"use client"

import { usePathname, useSearchParams } from "next/navigation"
import { useEffect, useSyncExternalStore } from "react"
import { isNavigating, navigationEnded, onNavigation } from "@/lib/navigation"

const notOnServer = () => false

/**
 * A line on top of the window while the next page is on its way: on a slow network the old page stays for a second, and without the line a
 * click seems to have done nothing (ADR 0055). A page that comes at once shows no line. Screen readers hear the new page from Next.
 */
export function NavigationProgress() {
  const waiting = useSyncExternalStore(onNavigation, isNavigating, notOnServer)
  const pathname = usePathname()
  const search = useSearchParams().toString()
  useEffect(() => navigationEnded(), [pathname, search])
  return waiting ? <div aria-hidden="true" data-navigation-progress="" className="navigation-progress" /> : null
}
