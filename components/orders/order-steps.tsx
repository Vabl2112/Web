"use client"

import { useState } from "react"
import { FormAlert } from "@/components/auth/form-alert"
import { TextField } from "@/components/auth/text-field"
import { TextAreaField } from "@/components/cabinet/fields"
import { DraftNotice } from "@/components/draft-notice"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useDraft } from "@/hooks/use-draft"
import { agreedDayLimits, agreedDayProblem } from "@/lib/agreed-day"
import { unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { ApiError, errorTextOf } from "@/lib/api/errors"
import { rublesOfMinor } from "@/lib/cabinet"
import { formatPrice } from "@/lib/format"
import { refreshInbox } from "@/lib/messaging-hooks"
import {
  MAX_ORDER_REASON,
  type Order,
  type OrderAction,
  type StepForm,
  actionLabel,
  dateOrNothing,
  reasonBody,
  reasonProblem,
  requiredPrice,
  showcasePriceOf,
  stepFormOf,
} from "@/lib/orders"
import { refreshOrders } from "@/lib/orders-hooks"

type StepBody = { priceMinor?: number; dueDate?: string } | { reason?: string } | undefined

/** One step of the API by its action; the answer is the order after it. */
function callStep(id: string, action: OrderAction, body: StepBody): Promise<Order> {
  const params = { params: { path: { id } } }
  switch (action) {
    case "ACCEPT":
      return unwrap(api.POST("/v1/orders/{id}/accept", { ...params, body: (body ?? {}) as { priceMinor?: number; dueDate?: string } }))
    case "DECLINE":
      return unwrap(api.POST("/v1/orders/{id}/decline", { ...params, body: (body ?? {}) as { reason?: string } }))
    case "CANCEL":
      return unwrap(api.POST("/v1/orders/{id}/cancel", { ...params, body: (body ?? {}) as { reason?: string } }))
    case "MARK_READY":
      return unwrap(api.POST("/v1/orders/{id}/ready", params))
    default:
      return unwrap(api.POST("/v1/orders/{id}/complete", params))
  }
}

type AskingForm = Exclude<StepForm, "none">

/** What the dialog of a step is called and what it says. */
function wordsOf(order: Order, action: OrderAction, form: AskingForm): { title: string; description: string } {
  if (action === "MARK_READY") return { title: "Работа готова?", description: "Покупатель узнает об этом и сможет подтвердить получение. Вернуть заказ в работу будет нельзя." }
  if (action === "COMPLETE") return { title: "Всё получили?", description: "Заказ завершится, и изменить это будет нельзя. Если что-то не так, сначала напишите мастеру." }
  if (form === "price") {
    const seen = showcasePriceOf(order)
    const description =
      seen === undefined
        ? "Назовите цену и, если хотите, срок. Заказ пойдёт в работу, когда покупатель согласится."
        : `На витрине ${formatPrice(seen)}. По этой цене${order.wantedBy ? " и не позже желаемой даты" : ""} заказ сразу пойдёт в работу, другие условия сначала подтвердит покупатель.`
    return { title: "Назвать цену", description }
  }
  if (form === "reason") {
    return { title: order.proposedAt ? "Отказаться от заказа" : "Отклонить заказ", description: `Можно коротко объяснить почему — ${order.myRole === "BUYER" ? "мастер" : "покупатель"} это увидит.` }
  }
  return { title: "Отменить заказ", description: `Заказ уже в работе, поэтому причина обязательна. ${order.myRole === "BUYER" ? "Мастер" : "Покупатель"} её увидит.` }
}

const BLANK = { price: "", dueDate: "", reason: "" }
type StepFields = typeof BLANK

interface StepDialogProps {
  order: Order
  action: OrderAction
  form: AskingForm
  onReceived?: () => void
  /** The step was refused because the order has moved on: the window has nothing to ask any more. */
  onRefused(text: string): void
  onClose(): void
}

/** The other side has answered meanwhile, or this step arrived and only its answer was lost. */
const hasMovedOn = (error: unknown) => error instanceof ApiError && error.code === "ORDER_STATE"

function StepDialog({ order, action, form, onReceived, onRefused, onClose }: StepDialogProps) {
  // A ready product starts with the price the buyer has seen.
  const [fields, setFields, draft] = useDraft(`step:${order.id}:${action}`, form === "price" ? { ...BLANK, price: rublesOfMinor(showcasePriceOf(order)) } : BLANK)
  const [errors, setErrors] = useState<Partial<StepFields>>({})
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const change = (key: keyof StepFields) => (event: { target: { value: string } }) => {
    setFields((current) => ({ ...current, [key]: event.target.value }))
    setErrors((current) => ({ ...current, [key]: undefined }))
  }

  /** The body of the step, or nothing when a field needs a look; the field says why. */
  const bodyOf = (): { body: StepBody } | null => {
    if (form === "confirm") return { body: undefined }
    if (form !== "price") {
      const reason = reasonProblem(fields.reason, form === "required-reason")
      setErrors(reason ? { reason } : {})
      return reason ? null : { body: reasonBody(fields.reason) }
    }
    const price = requiredPrice(fields.price)
    const late = agreedDayProblem(fields.dueDate)
    setErrors({ ...("problem" in price ? { price: price.problem } : {}), ...(late ? { dueDate: late } : {}) })
    if ("problem" in price || late) return null
    const due = dateOrNothing(fields.dueDate)
    return { body: { priceMinor: price.minor, ...(due ? { dueDate: due } : {}) } }
  }

  const submit = async () => {
    const ready = bodyOf()
    if (ready === null) return
    setBusy(true)
    setFailure(null)
    try {
      await callStep(order.id, action, ready.body)
      draft.clear()
      // Before the lists are read again: a finished order leaves its list, and this window goes with it.
      if (action === "COMPLETE") onReceived?.()
      await Promise.all([refreshOrders(), refreshInbox()])
      onClose()
    } catch (error) {
      if (hasMovedOn(error)) onRefused(errorTextOf(error))
      else setFailure(errorTextOf(error))
      // The order behind the dialog shows what it is now.
      void refreshOrders()
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      {failure ? <FormAlert message={failure} /> : null}
      <DraftNotice shown={draft.restored} onDrop={draft.clear} />
      {form === "price" ? (
        <>
          <TextField label="Цена, ₽" inputMode="decimal" value={fields.price} onChange={change("price")} error={errors.price} />
          <TextField
            label="Срок (необязательно)"
            type="date"
            {...agreedDayLimits()}
            value={fields.dueDate}
            onChange={change("dueDate")}
            error={errors.dueDate}
          />
        </>
      ) : null}
      {form === "reason" || form === "required-reason" ? (
        <TextAreaField
          label={form === "required-reason" ? "Причина" : "Причина (необязательно)"}
          rows={3}
          limit={MAX_ORDER_REASON}
          value={fields.reason}
          onChange={change("reason")}
          error={errors.reason}
        />
      ) : null}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          Назад
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Сохраняем…" : actionLabel(action, order)}
        </Button>
      </div>
    </form>
  )
}

interface OrderStepsProps {
  order: Order
  size?: "sm" | "default"
  /** The buyer has pressed «Получено» in a list: the way to the page of the order, where the rating is asked for (ADR 0064). */
  onReceived?: () => void
}

/**
 * The buttons of the steps that are the caller's now (`Order.actions`). A step that needs a price or a reason asks in a dialog, and so do
 * «Готово» and «Получено», which cannot be taken back (ADR 0061).
 */
export function OrderSteps({ order, size = "sm", onReceived }: OrderStepsProps) {
  const [asking, setAsking] = useState<OrderAction | null>(null)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  // Why the last step was refused is said also when the order has no steps left (ADR 0084).
  if (order.actions.length === 0) return failure ? <FormAlert message={failure} /> : null

  const run = async (action: OrderAction) => {
    setFailure(null)
    if (stepFormOf(action, order) !== "none") return setAsking(action)
    setBusy(true)
    try {
      await callStep(order.id, action, action === "ACCEPT" ? {} : undefined)
      await Promise.all([refreshOrders(), refreshInbox()])
    } catch (error) {
      setFailure(errorTextOf(error))
      // The order may have moved on meanwhile (the other side answered): read it again, so the buttons show what is possible now.
      void refreshOrders()
    } finally {
      setBusy(false)
    }
  }

  const form = asking ? stepFormOf(asking, order) : "none"
  return (
    <div className="flex flex-col gap-2">
      {failure ? <FormAlert message={failure} /> : null}
      <div className="flex flex-wrap gap-2">
        {order.actions.map((action) => (
          <Button
            key={action}
            type="button"
            size={size}
            disabled={busy}
            variant={action === "DECLINE" || action === "CANCEL" ? "outline" : "default"}
            onClick={() => void run(action)}
          >
            {actionLabel(action, order)}
          </Button>
        ))}
      </div>
      <Dialog open={asking !== null} onOpenChange={(next) => (next ? undefined : setAsking(null))}>
        <DialogContent>
          {asking && form !== "none" ? (
            <>
              <DialogHeader>
                <DialogTitle>{wordsOf(order, asking, form).title}</DialogTitle>
                <DialogDescription>{wordsOf(order, asking, form).description}</DialogDescription>
              </DialogHeader>
              <StepDialog
                onReceived={onReceived}
                order={order}
                action={asking}
                form={form}
                onRefused={(text) => {
                  setFailure(text)
                  setAsking(null)
                }}
                onClose={() => setAsking(null)}
              />
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}
