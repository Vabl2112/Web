import { useEffect, useEffectEvent, useSyncExternalStore } from "react"
import { SITE_BACK_EVENT, isAwaiting, onAwaiting } from "@/lib/site-back"

/** Calls [then] when the site answers again after a silence (`lib/site-back.ts`). */
export function useSiteBack(then: () => void): void {
  const back = useEffectEvent(then)
  useEffect(() => {
    const listener = () => back()
    window.addEventListener(SITE_BACK_EVENT, listener)
    return () => window.removeEventListener(SITE_BACK_EVENT, listener)
  }, [])
}

/** Whether the tab is waiting for the site to answer again. */
export function useAwaitingSite(): boolean {
  return useSyncExternalStore(onAwaiting, isAwaiting, () => false)
}
