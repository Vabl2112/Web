"use client"

import { MessageSquareText } from "lucide-react"
import { useState } from "react"
import { FormAlert } from "@/components/auth/form-alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { api } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
import { expectOk } from "@/lib/api/hooks"
import { useSession } from "@/lib/auth/session"
import { useFeatures } from "@/lib/features"

export const MAX_FEEDBACK_LENGTH = 2000

/** What is sent: the text trimmed, the contact only when given, and the path of the page without the query (it may hold a token). */
export function feedbackBody(text: string, contact: string, page: string) {
  const trimmedContact = contact.trim()
  return { text: text.trim(), page, ...(trimmedContact ? { contact: trimmedContact } : {}) }
}

function FeedbackForm({ asGuest, onDone }: { asGuest: boolean; onDone(): void }) {
  const [text, setText] = useState("")
  const [contact, setContact] = useState("")
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  if (sent) {
    return (
      <div className="flex flex-col gap-4">
        <FormAlert tone="info" message="Спасибо! Мы прочитаем каждое сообщение." />
        <div className="flex justify-end">
          <Button type="button" onClick={onDone}>
            Закрыть
          </Button>
        </div>
      </div>
    )
  }

  const send = async () => {
    if (!text.trim()) return setFailure("Напишите, что случилось или что улучшить.")
    setBusy(true)
    setFailure(null)
    try {
      await expectOk(api.POST("/v1/site-feedback", { body: feedbackBody(text, asGuest ? contact : "", window.location.pathname) }))
      setSent(true)
    } catch (error) {
      setFailure(errorTextOf(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        void send()
      }}
    >
      {failure ? <FormAlert message={failure} /> : null}
      <Label htmlFor="beta-feedback-text">Сообщение</Label>
      <Textarea
        id="beta-feedback-text"
        value={text}
        rows={5}
        maxLength={MAX_FEEDBACK_LENGTH}
        placeholder="Что не работает, что неудобно, чего не хватает?"
        onChange={(event) => setText(event.target.value)}
      />
      {asGuest ? (
        <>
          <Label htmlFor="beta-feedback-contact">Почта для ответа (необязательно)</Label>
          <Input
            id="beta-feedback-contact"
            type="email"
            autoComplete="email"
            maxLength={254}
            value={contact}
            onChange={(event) => setContact(event.target.value)}
          />
        </>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Отмена
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Отправляем…" : "Отправить"}
        </Button>
      </div>
    </form>
  )
}

/**
 * The button of feedback about the beta (ADR 0026), on every page while the backend has the flag on. The text goes by e-mail to the team;
 * a signed-in person is known by the account, a guest may leave an address for an answer.
 */
export function BetaFeedback() {
  const { siteFeedback } = useFeatures()
  const { isGuest } = useSession()
  const [open, setOpen] = useState(false)
  if (!siteFeedback) return null
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        // It floats over the page, so it is solid in the dark theme too, where an outlined button lets the page through.
        className="fixed bottom-4 left-4 z-40 size-10 gap-2 rounded-full p-0 shadow-md sm:h-8 sm:w-auto sm:px-3 dark:bg-popover dark:hover:bg-accent"
        onClick={() => setOpen(true)}
      >
        <MessageSquareText className="size-4" aria-hidden />
        <span className="sr-only sm:not-sr-only">Отзыв о бете</span>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Отзыв о бете</DialogTitle>
            <DialogDescription>Сайт в бета-версии. Расскажите, что сломалось или что сделать лучше — письмо уйдёт команде.</DialogDescription>
          </DialogHeader>
          {open ? <FeedbackForm asGuest={isGuest} onDone={() => setOpen(false)} /> : null}
        </DialogContent>
      </Dialog>
    </>
  )
}
