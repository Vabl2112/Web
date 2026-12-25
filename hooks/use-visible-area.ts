import * as React from 'react'

function subscribe(onChange: () => void) {
  const viewport = window.visualViewport
  viewport?.addEventListener('resize', onChange)
  viewport?.addEventListener('scroll', onChange)
  return () => {
    viewport?.removeEventListener('resize', onChange)
    viewport?.removeEventListener('scroll', onChange)
  }
}

/** The area as one string, so that the same numbers are the same value; empty where it is not known or the page is zoomed by hand. */
function readArea() {
  const viewport = window.visualViewport
  if (!viewport || Math.abs(viewport.scale - 1) > 0.01) return ''
  return `${Math.round(viewport.offsetTop)} ${Math.round(viewport.height)}`
}

const nothing = () => () => {}

/**
 * The part of the screen that is really seen: the keyboard of a phone covers the bottom of the page and `dvh` does not know of it. `null`
 * while it is not asked for or not known.
 */
export function useVisibleArea(active: boolean): { top: number; height: number } | null {
  const area = React.useSyncExternalStore(active ? subscribe : nothing, active ? readArea : () => '', () => '')
  return React.useMemo(() => {
    if (area === '') return null
    const [top, height] = area.split(' ').map(Number)
    return { top, height }
  }, [area])
}
