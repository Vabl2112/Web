import * as React from 'react'

/** From this width (`lg` of Tailwind) a screen is wide enough for two panes side by side. */
const WIDE_BREAKPOINT = 1024

function subscribeWide(onChange: () => void) {
  const mql = window.matchMedia(`(min-width: ${WIDE_BREAKPOINT}px)`)
  mql.addEventListener('change', onChange)
  return () => mql.removeEventListener('change', onChange)
}

/** The same as `useIsWide`, asked at the moment of an action and not for the drawing. */
export const isWideNow = () => window.innerWidth >= WIDE_BREAKPOINT

/** Whether the screen is at least `lg` wide; the server render and the first client render say "not wide". */
export function useIsWide() {
  return React.useSyncExternalStore(
    subscribeWide,
    isWideNow,
    () => false,
  )
}
