import * as React from 'react'

const MOBILE_BREAKPOINT = 768

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
  mql.addEventListener('change', onChange)
  return () => mql.removeEventListener('change', onChange)
}

/** From this width (`lg` of Tailwind) a screen is wide enough for two panes side by side. */
const WIDE_BREAKPOINT = 1024

function subscribeWide(onChange: () => void) {
  const mql = window.matchMedia(`(min-width: ${WIDE_BREAKPOINT}px)`)
  mql.addEventListener('change', onChange)
  return () => mql.removeEventListener('change', onChange)
}

/** Whether the screen is at least `lg` wide; the server render and the first client render say "not wide". */
export function useIsWide() {
  return React.useSyncExternalStore(
    subscribeWide,
    () => window.innerWidth >= WIDE_BREAKPOINT,
    () => false,
  )
}

export function useIsMobile() {
  // The server render and the first client render are "not mobile"; the real value follows the media query.
  return React.useSyncExternalStore(
    subscribe,
    () => window.innerWidth < MOBILE_BREAKPOINT,
    () => false,
  )
}
