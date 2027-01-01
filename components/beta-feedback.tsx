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

/** Asks for the form from another place of the page: the menu and the footer of a phone, the notice of a hidden showcase. */
const ASKED = "egg-beta-feedback"

/** The links of our mails end with it: the form opens as a letter to the team (ADR 0064). */
export const SUPPORT_HASH = "#support"

type Reason = "beta" | "support"

const WORDS: Record<Reason, { title: string; description: string; placeholder: string }> = {
  beta: {
    title: "Отзыв о бете",
    description: "Сайт в бета-версии. Расскажите, что сломалось или что сделать лучше — письмо уйдёт команде.",
    placeholder: "Что не работает, что неудобно, чего не хватает?",
  },
  support: {
    title: "Написать команде",
    description: "Вопрос о решении администрации или просьба: письмо уйдёт команде сайта, ответ придёт на почту.",
    placeholder: "Что случилось и о какой витрине или каком аккаунте речь?",
  },
}

const ask = (reason: Reason) => window.dispatchEvent(new CustomEvent<Reason>(ASKED, { detail: reason }))

/** What is sent: the text trimmed, the contact only when given, and the path of the page without the query (it may hold a token). */
export function feedbackBody(text: string, contact: string, page: string, reason: Reason = "beta") {
  const trimmedContact = contact.trim()
  return { text: text.trim(), page, ...(trimmedContact ? { contact: trimmedContact } : {}), ...(reason === "support" ? { reason: "SUPPORT" as const } : {}) }
}

function FeedbackForm({ asGuest, reason, onDone }: { asGuest: boolean; reason: Reason; onDone(): void }) {
  const [text, setText] = useState("")
  const [contact, setContact] = useState("")
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [wrong, setWrong] = useState<"text" | "contact" | null>(null)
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

  const refuse = (field: "text" | "contact", message: string) => {
    setWrong(field)
    setFailure(message)
  }

  const send = async () => {
    if (!text.trim()) return refuse("text", reason === "support" ? "Напишите, что случилось." : "Напишите, что случилось или что улучшить.")
    if (reason === "support" && asGuest && !contact.trim()) return refuse("contact", "Укажите почту, на которую ответить.")
    if (text.length > MAX_FEEDBACK_LENGTH) return refuse("text", `Не длиннее ${MAX_FEEDBACK_LENGTH} символов.`)
    setWrong(null)
    setBusy(true)
    setFailure(null)
    try {
      await expectOk(api.POST("/v1/site-feedback", { body: feedbackBody(text, asGuest ? contact : "", window.location.pathname, reason) }))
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
      {failure ? <FormAlert id="beta-feedback-failure" message={failure} /> : null}
      <Label htmlFor="beta-feedback-text">Сообщение</Label>
      <LimitedTextarea
        id="beta-feedback-text"
        aria-invalid={wrong === "text" || undefined}
        aria-describedby={wrong === "text" ? "beta-feedback-failure" : undefined}
        value={text}
        rows={5}
        limit={MAX_FEEDBACK_LENGTH}
        placeholder={WORDS[reason].placeholder}
        onChange={(event) => {
          setText(event.target.value)
          setWrong(null)
        }}
      />
      {asGuest ? (
        <>
          <Label htmlFor="beta-feedback-contact">{reason === "support" ? "Почта для ответа" : "Почта для ответа (необязательно)"}</Label>
          <Input
            id="beta-feedback-contact"
            aria-invalid={wrong === "contact" || undefined}
            aria-describedby={wrong === "contact" ? "beta-feedback-failure" : undefined}
            type="email"
            autoComplete="email"
            maxLength={254}
            value={contact}
            onChange={(event) => {
              setContact(event.target.value)
              setWrong(null)
            }}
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
        ask("beta")
      }}
      {...props}
    >
      Отзыв о бете
    </button>
  )
}

/**
 * A way to write to the team from a page that has told the person something they may want to argue with. It does not depend on the feedback
 * about the beta (ADR 0083): only a server without a mailbox of the team has nobody to write to.
 */
export function WriteToTeam(props: Omit<ComponentProps<"button">, "type" | "onClick">) {
  const { support } = useFeatures()
  return support ? <button type="button" onClick={() => ask("support")} {...props} /> : null
}

/**
 * The form of a letter to the team, on every page: the feedback about the beta while the backend has its flag on (ADR 0026) and a letter of
 * support always (ADR 0083). On a window with a free margin beside the page the button of the beta floats in it (on all others,
 * `BetaFeedbackLine`). The text goes by e-mail; a signed-in person is known by the account, a guest may leave an address for an answer.
 */
export function BetaFeedback() {
  const { siteFeedback, support } = useFeatures()
  const { isGuest } = useSession()
  const [open, setOpen] = useState(false)
  // Kept while the window closes, so its words do not change on the way out.
  const [reason, setReason] = useState<Reason>("beta")
  const show = (next: Reason) => {
    setReason(next)
    setOpen(true)
  }
  useEffect(() => {
    const asked = (event: Event) => show((event as CustomEvent<Reason>).detail)
    const byAddress = () => {
      if (window.location.hash !== SUPPORT_HASH) return
      // Without the mark a reload or a way back does not open the window again.
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search)
      show("support")
    }
    byAddress()
    window.addEventListener(ASKED, asked)
    window.addEventListener("hashchange", byAddress)
    return () => {
      window.removeEventListener(ASKED, asked)
      window.removeEventListener("hashchange", byAddress)
    }
  }, [])
  if (!siteFeedback && !support) return null
  return (
    <>
      {siteFeedback ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          // It floats over the page, so it is solid in the dark theme too, where an outlined button lets the page through.
          className="fixed bottom-4 left-4 z-40 hidden gap-2 rounded-full shadow-md min-[1600px]:inline-flex dark:bg-popover dark:hover:bg-accent"
          onClick={() => show("beta")}
        >
          <MessageSquareText className="size-4" aria-hidden />
          Отзыв о бете
        </Button>
      ) : null}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{WORDS[reason].title}</DialogTitle>
            <DialogDescription>{WORDS[reason].description}</DialogDescription>
          </DialogHeader>
          {open ? <FeedbackForm asGuest={isGuest} reason={reason} onDone={() => setOpen(false)} /> : null}
        </DialogContent>
      </Dialog>
    </>
  )
}
