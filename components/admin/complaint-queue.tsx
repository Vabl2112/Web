"use client"

import { useState } from "react"
import Link from "@/components/link"
import { FormAlert } from "@/components/auth/form-alert"
import { LimitedTextarea } from "@/components/limited-textarea"
import { NoAccess } from "@/components/admin/no-access"
import { ComplaintOrders } from "@/components/admin/complaint-orders"
import { DeleteFeedbackButton } from "@/components/catalog/feedback-list"
import { FeedbackReplyText } from "@/components/catalog/feedback-reply"
import { Chip } from "@/components/catalog/filters"
import { Stars } from "@/components/catalog/rating-stars"
import { LoadFailure } from "@/components/load-failure"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { api } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
import { expectOk, useGet } from "@/lib/api/hooks"
import { complaintsKey, refreshAdmin } from "@/lib/admin-hooks"
import {
  COMPLAINT_STATES,
  MAX_RESOLUTION_NOTE,
  REASON_LABELS,
  STATE_LABELS,
  STATUS_LABELS,
  TARGET_LABELS,
  type AdminComplaint,
  type ComplaintState,
  targetHref,
} from "@/lib/complaints"

const COMPLAINTS_PAGE = 50

type Decision = "DISMISSED" | "ACTION_TAKEN"

const DECISIONS: Record<Decision, { title: string; description: string; label: string }> = {
  DISMISSED: {
    title: "Отклонить жалобу",
    description: "Нарушения нет. Заметка останется в журнале действий.",
    label: "Отклонить",
  },
  ACTION_TAKEN: {
    title: "Меры приняты",
    description: "Сначала примите меры (например, приостановите витрину или аккаунт, снимите заявку с биржи, удалите отзыв), потом закройте жалобу. Заметка останется в журнале.",
    label: "Закрыть жалобу",
  },
}

const dateTime = new Intl.DateTimeFormat("ru-RU", { dateStyle: "short", timeStyle: "short" })

function ResolveForm({ complaint, decision, onDone }: { complaint: AdminComplaint; decision: Decision; onDone(): void }) {
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const confirm = async () => {
    if (note.length > MAX_RESOLUTION_NOTE) return setFailure(`Не длиннее ${MAX_RESOLUTION_NOTE} символов.`)
    setBusy(true)
    setFailure(null)
    try {
      const trimmed = note.trim()
      await expectOk(
        api.POST("/v1/admin/complaints/{id}/resolve", {
          params: { path: { id: complaint.id } },
          body: { decision, ...(trimmed ? { note: trimmed } : {}) },
        }),
      )
      await refreshAdmin()
      onDone()
    } catch (error) {
      setFailure(errorTextOf(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {failure ? <FormAlert message={failure} /> : null}
      <Label htmlFor="resolution-note">Заметка (необязательно)</Label>
      <LimitedTextarea id="resolution-note" value={note} rows={3} limit={MAX_RESOLUTION_NOTE} onChange={(event) => setNote(event.target.value)} />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Отмена
        </Button>
        <Button type="button" disabled={busy} onClick={() => void confirm()}>
          {busy ? "Сохраняем…" : DECISIONS[decision].label}
        </Button>
      </div>
    </div>
  )
}

function Person({ label, person }: { label: string; person: AdminComplaint["reporter"] | undefined }) {
  if (!person) return null
  return (
    <span>
      {label}: {person.name} ({person.email}){person.status !== "ACTIVE" ? ` — ${person.status === "SUSPENDED" ? "приостановлен" : "удалён"}` : ""}
    </span>
  )
}

function ComplaintItem({ complaint }: { complaint: AdminComplaint }) {
  const [decision, setDecision] = useState<Decision | null>(null)
  const href = targetHref(complaint)
  const title = complaint.targetTitle ?? (complaint.targetKind === "CONVERSATION" ? "Переписка" : complaint.feedback ? "Открыть на витрине" : "Материал недоступен")
  return (
    <li className="flex flex-col gap-2 p-4" aria-label={`Жалоба: ${REASON_LABELS[complaint.reason]}`}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline">{TARGET_LABELS[complaint.targetKind]}</Badge>
        {href ? (
          <Link href={href} target="_blank" className="font-medium underline-offset-4 hover:underline">
            {title}
          </Link>
        ) : (
          <span className="font-medium">{title}</span>
        )}
        <Badge variant={complaint.status === "OPEN" ? "default" : "secondary"}>{STATUS_LABELS[complaint.status]}</Badge>
        <span className="ml-auto text-sm text-muted-foreground">{dateTime.format(new Date(complaint.createdAt))}</span>
      </div>
      <p className="font-medium">{REASON_LABELS[complaint.reason]}</p>
      {complaint.text ? <p className="whitespace-pre-line text-sm">{complaint.text}</p> : null}
      <div className="flex flex-col gap-0.5 text-sm text-muted-foreground">
        <Person label="Автор жалобы" person={complaint.reporter} />
        <Person label="На кого" person={complaint.accused} />
      </div>
      {complaint.feedback ? (
        <div className="flex flex-col gap-2 rounded-lg bg-muted p-3 text-sm">
          <Stars value={complaint.feedback.rating} />
          <span className="sr-only">Оценка {complaint.feedback.rating} из 5</span>
          <p className="whitespace-pre-line">{complaint.feedback.text ?? "Отзыв без текста."}</p>
          {complaint.feedback.reply ? <FeedbackReplyText reply={complaint.feedback.reply} /> : null}
          <DeleteFeedbackButton id={complaint.feedback.id} label="Удалить отзыв" onDeleted={() => void refreshAdmin()} />
        </div>
      ) : null}
      <ComplaintOrders complaint={complaint} />
      {complaint.resolvedAt ? (
        <p className="text-sm text-muted-foreground">
          Решено {dateTime.format(new Date(complaint.resolvedAt))}
          {complaint.resolutionNote ? `: ${complaint.resolutionNote}` : ""}
        </p>
      ) : null}
      {complaint.status === "OPEN" ? (
        <div className="flex flex-wrap gap-2">
          {complaint.creatorId && complaint.targetKind !== "FEEDBACK" ? (
            <Button asChild variant="outline" size="sm">
              <Link href={`/admin/moderation/${complaint.creatorId}`}>Витрина в модерации</Link>
            </Button>
          ) : null}
          <Button type="button" variant="outline" size="sm" onClick={() => setDecision("DISMISSED")}>
            Отклонить
          </Button>
          <Button type="button" size="sm" onClick={() => setDecision("ACTION_TAKEN")}>
            Меры приняты
          </Button>
        </div>
      ) : null}
      <Dialog open={decision !== null} onOpenChange={(next) => !next && setDecision(null)}>
        <DialogContent>
          {decision ? (
            <>
              <DialogHeader>
                <DialogTitle>{DECISIONS[decision].title}</DialogTitle>
                <DialogDescription>{DECISIONS[decision].description}</DialogDescription>
              </DialogHeader>
              <ResolveForm complaint={complaint} decision={decision} onDone={() => setDecision(null)} />
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </li>
  )
}

/** The complaints (ADR 0028): the new ones oldest first, the resolved ones newest first. */
export function ComplaintQueue({ state }: { state: ComplaintState }) {
  const { data, error, isLoading, mutate } = useGet(
    complaintsKey(state),
    () => api.GET("/v1/admin/complaints", { params: { query: { state, limit: COMPLAINTS_PAGE } } }),
    { shouldRetryOnError: false, revalidateOnFocus: true },
  )

  if (error?.status === 403) return <NoAccess />

  return (
    <section className="flex flex-col gap-4">
      <nav aria-label="Списки жалоб" className="flex flex-wrap gap-2">
        {COMPLAINT_STATES.map((option) => (
          <Chip key={option} href={`/admin/complaints?state=${option}`} active={option === state}>
            {STATE_LABELS[option]}
          </Chip>
        ))}
      </nav>
      {error ? <LoadFailure message={errorTextOf(error)} onRetry={() => mutate()} /> : null}
      {isLoading ? <p className="text-sm text-muted-foreground">Загружаем…</p> : null}
      {data && data.items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground">Жалоб нет.</p>
      ) : null}
      {data && data.items.length > 0 ? (
        <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
          {data.items.map((complaint) => (
            <ComplaintItem key={complaint.id} complaint={complaint} />
          ))}
        </ul>
      ) : null}
      {data?.nextCursor ? <p className="text-sm text-muted-foreground">Показаны первые {COMPLAINTS_PAGE}.</p> : null}
    </section>
  )
}
