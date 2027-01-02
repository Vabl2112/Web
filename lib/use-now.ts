"use client"

import { useEffect, useState } from "react"

export const MINUTE_MS = 60_000

/** The current time, read again every minute, for ages that are shown on a page that stays open ("waits 5 h"). */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), MINUTE_MS)
    return () => clearInterval(timer)
  }, [])
  return now
}

/**
 * The current day, for a page that stays open over midnight: what was written «today» is of yesterday then and has to say so (ADR 0087). The
 * answer changes with the day only, so nothing is drawn every minute.
 */
export function useToday(): Date {
  const [today, setToday] = useState(() => new Date())
  useEffect(() => {
    const look = () =>
      setToday((known) => {
        const now = new Date()
        return now.toDateString() === known.toDateString() ? known : now
      })
    const timer = setInterval(look, MINUTE_MS)
    return () => clearInterval(timer)
  }, [])
  return today
}
