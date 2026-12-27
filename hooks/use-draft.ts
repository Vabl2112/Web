"use client"

import { type Dispatch, type SetStateAction, useCallback, useEffect, useState } from "react"
import { useCodeReady } from "@/components/auth/early-form"
import { useSession } from "@/lib/auth/session"
import { draftKey, dropDraft, keepDraft, readDraft } from "@/lib/drafts"

export interface KeptDraft<T> {
  /** What the form begins with: the draft when there is one, otherwise the blank form. */
  initial: T
  /** The form began with a draft, and the person is told so. */
  restored: boolean
  /** The form is sent, or the person starts anew: the draft is not needed any more. */
  drop(): void
}

/**
 * For a form that keeps its own state (react-hook-form): what it begins with. `useKeeping` keeps what is typed after that. The server
 * knows no drafts, and neither may the first drawing of its page in the browser: a form that is in the first HTML stands in `EarlyPart`
 * or `WithCode`, which begin it anew when the drafts can be read.
 */
export function useKeptDraft<T>(place: string, blank: T): KeptDraft<T> & { key: string | null } {
  const { account } = useSession()
  const ready = useCodeReady()
  const key = ready && account ? draftKey(account.id, place) : null
  const [{ initial, restored }, setBegun] = useState(() => {
    const kept = key ? readDraft(key, blank) : null
    return { initial: kept ?? blank, restored: kept !== null }
  })
  const drop = useCallback(() => {
    if (key) dropDraft(key)
    setBegun((begun) => (begun.restored ? { ...begun, restored: false } : begun))
  }, [key])
  return { key, initial, restored, drop }
}

/** Keeps [value] under [key] as it changes, while it says more than [blank]. */
export function useKeeping<T>(key: string | null, value: T, blank: T) {
  useEffect(() => {
    if (key) keepDraft(key, value, blank)
  }, [key, value, blank])
}

export interface Draft {
  restored: boolean
  /** The form is sent: it is blank again and nothing of it is kept. */
  clear(): void
}

/** `useState` for what a person types at [place]: it is there again after a closed window, another page, a reload or a new sign-in. */
export function useDraft<T>(place: string, blank: T): [T, Dispatch<SetStateAction<T>>, Draft] {
  // The form is what it was when it opened: a reading of the page behind it must not turn what is typed into "nothing new".
  const [first] = useState(blank)
  const kept = useKeptDraft(place, first)
  const [value, setValue] = useState(kept.initial)
  useKeeping(kept.key, value, first)
  const { drop } = kept
  const clear = useCallback(() => {
    drop()
    setValue(first)
  }, [drop, first])
  return [value, setValue, { restored: kept.restored, clear }]
}
