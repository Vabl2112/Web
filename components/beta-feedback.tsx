"use client"

import { MessageSquareText } from "lucide-react"
import { type ComponentProps, useEffect, useState } from "react"
import { FormAlert } from "@/components/auth/form-alert"
import { LimitedTextarea } from "@/components/limited-textarea"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { api } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
import { expectOk } from "@/lib/api/hooks"
import { useSession } from "@/lib/auth/session"
import { useFeatures } from "@/lib/features"

export const MAX_FEEDBACK_LENGTH = 2000

/** Asks for the form from another place of the page: the menu and the footer of a phone. */
const ASKED = "egg-beta-feedback"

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
    if (text.length > MAX_FEEDBACK_LENGTH) return setFailure(`Не длиннее ${MAX_FEEDBACK_LENGTH} символов.`)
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
      <LimitedTextarea
        id="beta-feedback-text"
        value={text}
        rows={5}
        limit={MAX_FEEDBACK_LENGTH}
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
 * «Отзыв о бете» as a line of a menu or of the footer. It stands there wherever the page fills the window: a button that floats over it
 * covered what a buyer came for (the search of the front page, the price of a listing). Nothing is shown while the feedback is off.
 */
export function BetaFeedbackLine({ onClick, ...props }: Omit<ComponentProps<"button">, "type" | "children">) {
  const { siteFeedback } = useFeatures()
  if (!siteFeedback) return null
  return (
    <button
      type="button"
      onClick={(event) => {
        onClick?.(event)
        window.dispatchEvent(new Event(ASKED))
      }}
      {...props}
    >
      Отзыв о бете
    </button>
  )
}

/**
 * The feedback about the beta (ADR 0026), on every page while the backend has the flag on: the form, and on a window with a free
 * margin beside the page the button that floats in it (on all others, `BetaFeedbackLine`). The text goes by e-mail to the team; a signed-in person is known by the account, a
 * guest may leave an address for an answer.
 */
export function BetaFeedback() {
  const { siteFeedback } = useFeatures()
  const { isGuest } = useSession()
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const ask = () => setOpen(true)
    window.addEventListener(ASKED, ask)
    return () => window.removeEventListener(ASKED, ask)
  }, [])
  if (!siteFeedback) return null
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        // It floats over the page, so it is solid in the dark theme too, where an outlined button lets the page through.
        className="fixed bottom-4 left-4 z-40 hidden gap-2 rounded-full shadow-md min-[1600px]:inline-flex dark:bg-popover dark:hover:bg-accent"
        onClick={() => setOpen(true)}
      >
        <MessageSquareText className="size-4" aria-hidden />
        Отзыв о бете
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
