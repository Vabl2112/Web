"use client"

import { useState } from "react"
import { FormAlert } from "@/components/auth/form-alert"
import { Button } from "@/components/ui/button"
import { useAwaitingSite, useSiteBack } from "@/hooks/use-site-back"

/**
 * What could not be read, with the button to try again: a page must not wait for ever or stay empty (ADR 0061). When the site was silent, it
 * tries by itself as soon as the site answers (ADR 0089).
 */
export function LoadFailure({ message, onRetry }: { message: string; onRetry(): Promise<unknown> }) {
  const [busy, setBusy] = useState(false)
  const awaiting = useAwaitingSite()
  const retry = async () => {
    setBusy(true)
    // A new failure is shown by the page, which draws this again.
    await onRetry().catch(() => undefined)
    setBusy(false)
  }
  useSiteBack(() => void retry())
  return (
    <div className="flex flex-col items-start gap-3">
      <FormAlert message={message} />
      {awaiting ? <p className="text-sm text-muted-foreground">Как только сайт ответит, всё загрузится само.</p> : null}
      <Button type="button" variant="outline" disabled={busy} onClick={() => void retry()}>
        {busy ? "Пробуем…" : "Повторить"}
      </Button>
    </div>
  )
}
