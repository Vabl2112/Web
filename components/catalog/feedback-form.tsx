"use client"

import { useState } from "react"
import Link from "@/components/link"
import { usePathname } from "next/navigation"
import { Star } from "lucide-react"
import { FormAlert } from "@/components/auth/form-alert"
import { DeleteFeedbackButton } from "@/components/catalog/feedback-list"
import { FeedbackReplyText } from "@/components/catalog/feedback-reply"
import { Stars } from "@/components/catalog/rating-stars"
import { LimitedTextarea } from "@/components/limited-textarea"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { useDraft } from "@/hooks/use-draft"
import { unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { ApiError, errorTextOf } from "@/lib/api/errors"
import { useGet } from "@/lib/api/hooks"
import { useSession } from "@/lib/auth/session"
import { useKnownFeatures } from "@/lib/features"
import { guestFeedbackHint, noContactHint } from "@/lib/feedback"
import { cn } from "@/lib/utils"

const MAX_TEXT = 2000
const STARS = [1, 2, 3, 4, 5]
const BLANK = { rating: 0, text: "" }

/** The key of what the signed-in person may do on this showcase; the tab refreshes it after any change. */
export const mineKey = (creatorId: string) => ["feedback-mine", creatorId] as const

/** What the signed-in person may do on this showcase and the feedback they left; nothing is read for a guest. The form and the list share it. */
export function useMyFeedback(creatorId: string) {
  const { account } = useSession()
  return useGet(account === null ? null : mineKey(creatorId), () => api.GET("/v1/creators/{id}/feedback/mine", { params: { path: { id: creatorId } } }), {
    shouldRetryOnError: false,
    revalidateOnFocus: false,
  })
}

interface FeedbackFormProps {
  creatorId: string
  /** The words above the stars. */
  title?: string
  /** Called after feedback was left or deleted, so the list and the stars on the page are read again. */
  onChanged(): void
}

/**
 * Where a person leaves their feedback (AC-47). A guest is sent to sign in; a person who may not leave it yet is told how to get there
 * (with orders on, an order the master accepted, ADR 0029; otherwise an answer of the master in a conversation); the owner sees nothing; everybody else has the stars and the text, or their feedback with a button to delete it.
 */
export function FeedbackForm({ creatorId, title = "Оставить отзыв", onChanged }: FeedbackFormProps) {
  const { account, isLoading } = useSession()
  const features = useKnownFeatures()
  const pathname = usePathname()
  const [{ rating, text }, setForm, draft] = useDraft(`feedback:${creatorId}`, BLANK)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const { data: mine, mutate } = useMyFeedback(creatorId)

  if (isLoading) return null
  if (account === null) {
    if (features === undefined) return null
    const { text: hint, goal } = guestFeedbackHint(features)
    return (
      <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
        {hint}
        {goal ? (
          <>
            {" "}
            <Link href={`/login?returnTo=${encodeURIComponent(`${pathname}#feedback`)}`} className="underline underline-offset-4">
              Войдите
            </Link>
            , {goal}.
          </>
        ) : null}
      </p>
    )
  }
  if (mine === undefined) return null

  if (mine.feedback) {
    return (
      <section className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
        <h3 className="font-semibold">Ваш отзыв</h3>
        <Stars value={mine.feedback.rating} />
        {mine.feedback.text ? <p className="whitespace-pre-line">{mine.feedback.text}</p> : null}
        {mine.feedback.reply ? <FeedbackReplyText reply={mine.feedback.reply} /> : null}
        <DeleteFeedbackButton
          id={mine.feedback.id}
          label="Удалить мой отзыв"
          onDeleted={() => {
            void mutate()
            onChanged()
          }}
        />
      </section>
    )
  }

  if (!mine.canLeave) {
    return mine.reason === "NO_CONTACT" && features !== undefined ? (
      <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">{noContactHint(features)}</p>
    ) : null
  }

  const send = async () => {
    if (text.length > MAX_TEXT) return setFailure(`Не длиннее ${MAX_TEXT} символов.`)
    setBusy(true)
    setFailure(null)
    try {
      await unwrap(api.POST("/v1/creators/{id}/feedback", { params: { path: { id: creatorId } }, body: { rating, ...(text.trim() ? { text } : {}) } }))
      draft.clear()
      await mutate()
      onChanged()
    } catch (error) {
      setFailure(errorTextOf(error))
      // Left in another window, or not allowed any more: the place of the form shows what is true now.
      if (error instanceof ApiError && (error.status === 409 || error.status === 403)) await mutate()
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4"
      onSubmit={(event) => {
        event.preventDefault()
        void send()
      }}
    >
      <h3 className="font-semibold">{title}</h3>
      {failure ? <FormAlert message={failure} /> : null}
      <fieldset className="flex flex-col gap-1">
        <legend className="text-sm font-medium">Ваша оценка</legend>
        <div className="flex gap-1">
          {STARS.map((star) => (
            <button
              key={star}
              type="button"
              aria-label={`Оценка ${star} из 5`}
              aria-pressed={rating === star}
              onClick={() => setForm((form) => ({ ...form, rating: star }))}
              className="flex size-9 items-center justify-center rounded-md transition-colors hover:bg-muted pointer-coarse:size-11"
            >
              <Star className={cn("size-6", star <= rating ? "fill-amber-400 text-amber-600 dark:text-amber-400" : "text-muted-foreground")} />
            </button>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="feedback-text" className="text-sm font-medium">
          Текст отзыва (необязательно)
        </Label>
        <LimitedTextarea id="feedback-text" rows={4} limit={MAX_TEXT} value={text} onChange={(event) => setForm((form) => ({ ...form, text: event.target.value }))} />
      </div>
      <Button type="submit" className="w-fit" disabled={busy || rating === 0}>
        {busy ? "Отправляем…" : "Отправить отзыв"}
      </Button>
    </form>
  )
}
