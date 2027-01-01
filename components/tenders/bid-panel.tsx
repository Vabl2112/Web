"use client"

import { type FormEvent, useState } from "react"
import { FormAlert } from "@/components/auth/form-alert"
import { TextField } from "@/components/auth/text-field"
import { TextAreaField } from "@/components/cabinet/fields"
import { DraftNotice } from "@/components/draft-notice"
import { EarlyPart } from "@/components/early-part"
import { useQuestion } from "@/components/question"
import { Button } from "@/components/ui/button"
import { useDraft } from "@/hooks/use-draft"
import { agreedDayLimits } from "@/lib/agreed-day"
import { expectGone, expectOk } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { ApiError } from "@/lib/api/errors"
import { rublesOfMinor } from "@/lib/cabinet"
import { type BidForm, type FormErrors, MAX_BID_TEXT, type Tender, bidTermsOf, checkBid, tenderErrorText } from "@/lib/tenders"
import { refreshTenders } from "@/lib/tenders-hooks"

function BidFields({ tender, onDone, onCancel }: { tender: Tender; onDone(): void; onCancel?(): void }) {
  const mine = tender.myBid
  const [form, setForm, draft] = useDraft<BidForm>(`bid:${tender.id}`, { price: rublesOfMinor(mine?.priceMinor), dueDate: mine?.dueDate ?? "", text: mine?.text ?? "" })
  const [errors, setErrors] = useState<FormErrors<BidForm>>({})
  const [failure, setFailure] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const change = (key: keyof BidForm) => (event: { target: { value: string } }) => {
    setForm((current) => ({ ...current, [key]: event.target.value }))
    setErrors((current) => ({ ...current, [key]: undefined }))
  }

  const send = async (event: FormEvent) => {
    event.preventDefault()
    const checked = checkBid(form)
    if ("errors" in checked) return setErrors(checked.errors)
    setBusy(true)
    setFailure(null)
    try {
      await expectOk(api.PUT("/v1/tenders/{id}/bid", { params: { path: { id: tender.id } }, body: checked.input }))
      draft.clear()
      await refreshTenders()
      onDone()
    } catch (error) {
      setFailure(tenderErrorText(error, "answer"))
      // The buyer has closed the request meanwhile: the page says so instead of asking for an answer.
      if (error instanceof ApiError && (error.status === 404 || error.status === 409)) void refreshTenders()
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={(event) => void send(event)} noValidate aria-label="Ваш отклик" className="flex flex-col gap-4">
      {failure ? <FormAlert message={failure} /> : null}
      <DraftNotice shown={draft.restored} onDrop={draft.clear} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Цена, ₽" inputMode="decimal" value={form.price} onChange={change("price")} error={errors.price} />
        <TextField label="Срок (необязательно)" type="date" {...agreedDayLimits()} value={form.dueDate} onChange={change("dueDate")} error={errors.dueDate} />
      </div>
      <TextAreaField
        label="Сообщение покупателю"
        hint="Цену и текст увидит только покупатель, другие мастера видят лишь число откликов."
        rows={4}
        limit={MAX_BID_TEXT}
        value={form.text}
        onChange={change("text")}
        error={errors.text}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>
          {busy ? "Отправляем…" : mine ? "Сохранить отклик" : "Откликнуться"}
        </Button>
        {onCancel ? (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Отмена
          </Button>
        ) : null}
      </div>
    </form>
  )
}

/** The master's own answer to a request: the form while there is none, then the answer with the way to change it or to take it back. */
export function BidPanel({ tender }: { tender: Tender }) {
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [ask, question] = useQuestion()
  const [failure, setFailure] = useState<string | null>(null)
  const mine = tender.myBid
  const open = tender.state === "OPEN"
  if (!mine && !open) return null

  const withdraw = async () => {
    if (!(await ask({ title: "Отозвать отклик?", text: "Покупатель его больше не увидит. Пока заявка открыта, можно откликнуться снова.", yes: "Отозвать" }))) return
    setBusy(true)
    setFailure(null)
    try {
      await expectGone(api.DELETE("/v1/tenders/{id}/bid", { params: { path: { id: tender.id } } }))
    } catch (error) {
      setFailure(tenderErrorText(error))
    }
    await refreshTenders()
    setBusy(false)
  }

  return (
    <section aria-label="Мой отклик" className="flex max-w-xl flex-col gap-4 rounded-xl border border-border p-4">
      <h3 className="font-semibold">{mine ? "Ваш отклик" : "Откликнуться на заявку"}</h3>
      {question}
      {failure ? <FormAlert message={failure} /> : null}
      {open && (editing || !mine) ? (
        <EarlyPart>
          <BidFields tender={tender} onDone={() => setEditing(false)} onCancel={mine ? () => setEditing(false) : undefined} />
        </EarlyPart>
      ) : null}
      {mine && !(open && editing) ? (
        <>
          <p className="font-medium">{bidTermsOf(mine).join(", ")}</p>
          <p className="text-sm whitespace-pre-wrap">{mine.text}</p>
          {open ? (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => setEditing(true)}>
                Изменить
              </Button>
              <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => void withdraw()}>
                Отозвать
              </Button>
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  )
}
