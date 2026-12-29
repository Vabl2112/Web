"use client"

import { useState } from "react"
import { FormAlert } from "@/components/auth/form-alert"
import { LimitedTextarea } from "@/components/limited-textarea"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { errorTextOf } from "@/lib/api/errors"
import { MAX_REASON_LENGTH, reasonProblem } from "@/lib/moderation"

interface ReasonDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  /** Makes the decision with the reason; throws when the API refused. The dialog closes when it did not throw. */
  onConfirm(reason: string): Promise<void>
  onClose(): void
}

function ReasonForm({ confirmLabel, onConfirm, onClose }: Pick<ReasonDialogProps, "confirmLabel" | "onConfirm" | "onClose">) {
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [wrong, setWrong] = useState(false)

  const confirm = async () => {
    const problem = reasonProblem(reason)
    setWrong(problem !== null)
    if (problem) return setFailure(problem)
    setBusy(true)
    setFailure(null)
    try {
      await onConfirm(reason.trim())
      onClose()
    } catch (error) {
      setFailure(errorTextOf(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        void confirm()
      }}
    >
      {failure ? <FormAlert id="reason-failure" message={failure} /> : null}
      <LimitedTextarea
        value={reason}
        rows={4}
        limit={MAX_REASON_LENGTH}
        placeholder="Причина"
        aria-label="Причина"
        aria-invalid={wrong || undefined}
        aria-describedby={wrong ? "reason-failure" : undefined}
        onChange={(event) => {
          setReason(event.target.value)
          setWrong(false)
        }}
      />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          Отмена
        </Button>
        <Button type="submit" variant="destructive" disabled={busy}>
          {busy ? "Сохраняем…" : confirmLabel}
        </Button>
      </div>
    </form>
  )
}

/** A decision that needs a reason (a rejection, a suspension): the reason is shown to the creator or kept in the audit log. */
export function ReasonDialog({ open, title, description, confirmLabel, onConfirm, onClose }: ReasonDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {open ? <ReasonForm confirmLabel={confirmLabel} onConfirm={onConfirm} onClose={onClose} /> : null}
      </DialogContent>
    </Dialog>
  )
}
