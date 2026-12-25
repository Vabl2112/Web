"use client"

import { useEffect, useState } from "react"

interface LazyPart<T> {
  /** What was loaded; nothing until then. */
  part?: T
  failed: boolean
}

/**
 * A part of the page whose code few visitors need, such as the chat window: it comes when [wanted], not with every page (ADR 0062).
 * A failure is told to the caller: an error of React here would take the whole page away. [load] must not change between renders.
 */
export function useLazyPart<T>(load: () => Promise<T>, wanted: boolean): LazyPart<T> {
  const [state, setState] = useState<LazyPart<T>>({ failed: false })
  const missing = wanted && state.part === undefined
  useEffect(() => {
    if (!missing) return
    let open = true
    load().then(
      (part) => open && setState({ part, failed: false }),
      () => open && setState({ failed: true }),
    )
    return () => {
      open = false
    }
  }, [load, missing])
  return state
}
