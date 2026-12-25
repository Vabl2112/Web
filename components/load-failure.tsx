"use client"

import { useState } from "react"
import { FormAlert } from "@/components/auth/form-alert"
import { Button } from "@/components/ui/button"

/** What could not be read, with the button to try again: a page must not wait for ever or stay empty (ADR 0061). */
export function LoadFailure({ message, onRetry }: { message: string; onRetry(): Promise<unknown> }) {
  const [busy, setBusy] = useState(false)
  const retry = async () => {
    setBusy(true)
    // A new failure is shown by the page, which draws this again.
    await onRetry().catch(() => undefined)
    setBusy(false)
  }
  return (
    <div className="flex flex-col items-start gap-3">
      <FormAlert message={message} />
      <Button type="button" variant="outline" disabled={busy} onClick={() => void retry()}>
        {busy ? "Пробуем…" : "Повторить"}
      </Button>
    </div>
  )
}
