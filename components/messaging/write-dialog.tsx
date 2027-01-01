"use client"

import { ConfirmAddress } from "@/components/auth/confirm-address"
import { MessageComposer } from "@/components/messaging/message-composer"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ApiError, errorTextOf } from "@/lib/api/errors"
import { quoted } from "@/lib/format"
import type { MessageContent } from "@/lib/messaging"

interface WriteDialogProps {
  open: boolean
  onOpenChange(open: boolean): void
  creatorId: string
  /** The title of the listing the person asks about. */
  about?: string
  prefill?: string
  /** A person without a confirmed address confirms it first and comes back to [returnTo]. */
  emailVerified: boolean
  returnTo: string
  onSend(content: MessageContent): Promise<void>
}

/** What the person asks about has left the site while they were writing (ADR 0084). The text is a draft for the whole showcase, so it is there, too. */
function refusalOf(error: unknown, about: string | undefined): string {
  if (!(error instanceof ApiError && error.code === "NOT_FOUND")) return errorTextOf(error)
  return about ? "Этой позиции больше нет на витрине. Откройте витрину мастера и нажмите «Написать»: ваш текст сохранится." : "Этой витрины сейчас нет на сайте."
}

/** The first message to a creator, over the page the person is on. */
export function WriteDialog({ open, onOpenChange, creatorId, about, prefill, emailVerified, returnTo, onSend }: WriteDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Написать мастеру</DialogTitle>
          <DialogDescription>{about ? `Вы спрашиваете о позиции ${quoted(about)}.` : "Расскажите, что вас интересует."}</DialogDescription>
        </DialogHeader>
        {emailVerified ? (
          <MessageComposer
            // A message that is prepared (the sums of the calculator) is a draft of its own: other sums begin another one.
            place={`write:${creatorId}:${prefill ?? ""}`}
            onSend={onSend}
            errorText={(error) => refusalOf(error, about)}
            submitLabel="Отправить"
            initialText={prefill}
          />
        ) : (
          <ConfirmAddress purpose="Чтобы написать мастеру" returnTo={returnTo} />
        )}
      </DialogContent>
    </Dialog>
  )
}
