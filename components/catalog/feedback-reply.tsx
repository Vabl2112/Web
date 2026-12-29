"use client"

import { useId, useState } from "react"
import { FormAlert } from "@/components/auth/form-alert"
import { LimitedTextarea } from "@/components/limited-textarea"
import { useQuestion } from "@/components/question"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { useDraft } from "@/hooks/use-draft"
import { expectOk, unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
import type { Feedback, FeedbackReply } from "@/lib/catalog"
import { MAX_REPLY_TEXT, feedbackDate, replyProblem } from "@/lib/feedback"

/** The public answer of the master under a feedback (ADR 0063). */
export function FeedbackReplyText({ reply }: { reply: FeedbackReply }) {
  return (
    <div className="flex flex-col gap-1 border-l-2 border-border pl-3">
      <p className="text-sm font-medium">
        Ответ мастера{" "}
        <time dateTime={reply.repliedAt} className="font-normal text-muted-foreground">
          {feedbackDate(reply.repliedAt)}
        </time>
      </p>
      <p className="whitespace-pre-line">{reply.text}</p>
    </div>
  )
}

function ReplyForm({ feedback, onDone, onChanged }: { feedback: Feedback; onDone(): void; onChanged(): void }) {
  const [text, setText, draft] = useDraft(`feedback-reply:${feedback.id}`, feedback.reply?.text ?? "")
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [wrong, setWrong] = useState(false)
  const id = useId()

  const send = async () => {
    const problem = replyProblem(text)
    setWrong(problem !== null)
    if (problem) return setFailure(problem)
    setBusy(true)
    setFailure(null)
    try {
      await unwrap(api.PUT("/v1/feedback/{id}/reply", { params: { path: { id: feedback.id } }, body: { text: text.trim() } }))
      draft.clear()
      onDone()
      onChanged()
    } catch (error) {
      setFailure(errorTextOf(error))
      setBusy(false)
    }
  }

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        void send()
      }}
    >
      {failure ? <FormAlert id={`${id}-failure`} message={failure} /> : null}
      <Label htmlFor={id}>Ваш ответ, его увидят все</Label>
      <LimitedTextarea
        id={id}
        rows={3}
        limit={MAX_REPLY_TEXT}
        value={text}
        aria-invalid={wrong || undefined}
        aria-describedby={wrong ? `${id}-failure` : undefined}
        onChange={(event) => {
          setText(event.target.value)
          setWrong(false)
        }}
      />
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? "Сохраняем…" : "Опубликовать ответ"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          Отмена
        </Button>
      </div>
    </form>
  )
}

/** What the master does with a feedback on their showcase: answers it, changes the answer or takes it back. */
export function ReplyControls({ feedback, onChanged }: { feedback: Feedback; onChanged(): void }) {
  const [writing, setWriting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [ask, question] = useQuestion()
  const [failure, setFailure] = useState<string | null>(null)

  const remove = async () => {
    if (!(await ask({ title: "Убрать ваш ответ?", text: "Посетители витрины его больше не увидят. Ответить можно будет снова.", yes: "Убрать" }))) return
    setBusy(true)
    setFailure(null)
    try {
      await expectOk(api.DELETE("/v1/feedback/{id}/reply", { params: { path: { id: feedback.id } } }))
      onChanged()
    } catch (error) {
      setFailure(errorTextOf(error))
    } finally {
      setBusy(false)
    }
  }

  if (writing) return <ReplyForm feedback={feedback} onDone={() => setWriting(false)} onChanged={onChanged} />
  return (
    <>
      {failure ? <FormAlert message={failure} /> : null}
      {question}
      <Button type="button" variant="outline" size="sm" onClick={() => setWriting(true)}>
        {feedback.reply ? "Изменить ответ" : "Ответить"}
      </Button>
      {feedback.reply ? (
        <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => void remove()}>
          Убрать ответ
        </Button>
      ) : null}
    </>
  )
}
