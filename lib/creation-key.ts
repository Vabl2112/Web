"use client"

import { useMemo, useRef } from "react"
import { useSession } from "@/lib/auth/session"
import { draftKey, dropDraft, keepDraft, readDraft } from "@/lib/drafts"

/** What was sent last and the key it had. */
export interface SentWithKey {
  text: string
  key: string
}

export const NOTHING_SENT: SentWithKey = { text: "", key: "" }

/** The key for [body]: the one of the last sending while nothing has changed since then, otherwise a new one. */
export function keyFor(last: SentWithKey, body: unknown, newKey: () => string = () => crypto.randomUUID()): SentWithKey {
  const text = JSON.stringify(body)
  return last.key !== "" && last.text === text ? last : { text, key: newKey() }
}

/** The header of a call that makes something (ADR 0076). */
export const withKey = (key: string) => ({ "Idempotency-Key": key })

/**
 * The key of the form at [place] that makes something (ADR 0076). When the connection breaks, nobody knows whether the thing was made: sent
 * again with the same key it is not made twice. A changed form is a new thing. The key lives as long as the draft of the form, so it
 * outlasts a closed window and a reload, too.
 */
export function useCreationKey(place: string) {
  const { account } = useSession()
  const last = useRef<SentWithKey | null>(null)
  const id = account ? draftKey(account.id, `${place}:key`) : null
  return useMemo(
    () => ({
      /** The header for sending [body]. */
      header(body: unknown) {
        last.current = keyFor(last.current ?? (id ? readDraft(id, NOTHING_SENT) : null) ?? NOTHING_SENT, body)
        if (id) keepDraft(id, last.current, NOTHING_SENT)
        return withKey(last.current.key)
      },
      /** The thing is made and the answer has come: the same words are a new thing from now on. */
      done() {
        last.current = null
        if (id) dropDraft(id)
      },
    }),
    [id],
  )
}
