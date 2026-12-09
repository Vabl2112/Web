"use client"

import { useId, useState } from "react"
import { FormAlert } from "@/components/auth/form-alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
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

const TITLES: Record<Exclude<StepForm, "none">, string> = {
  price: "Принять заказ",
  reason: "Отклонить заказ",
  "required-reason": "Отменить заказ",
}

const DESCRIPTIONS: Record<Exclude<StepForm, "none">, string> = {
  price: "Назовите цену и, если хотите, срок. Покупатель увидит их в заказе.",
  reason: "Можно коротко объяснить почему — покупатель или мастер это увидит.",
  "required-reason": "Заказ уже в работе, поэтому причина обязательна. Другая сторона её увидит.",
}

function StepDialog({ order, action, form, onClose }: { order: Order; action: OrderAction; form: Exclude<StepForm, "none">; onClose(): void }) {
  const [price, setPrice] = useState("")
  const [dueDate, setDueDate] = useState("")
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const ids = { price: useId(), due: useId(), reason: useId() }

  const submit = async () => {
    let body: StepBody
    if (form === "price") {
      const parsed = requiredPrice(price)
      if ("problem" in parsed) return setFailure(parsed.problem)
      const due = dateOrNothing(dueDate)
      body = { priceMinor: parsed.minor, ...(due ? { dueDate: due } : {}) }
    } else {
      const problem = reasonProblem(reason, form === "required-reason")
      if (problem) return setFailure(problem)
      body = reasonBody(reason)
    }
    setBusy(true)
    setFailure(null)
    try {
      await callStep(order.id, action, body)
      await Promise.all([refreshOrders(), refreshInbox()])
      onClose()
    } catch (error) {
      setFailure(errorTextOf(error))
      // The order may have moved on meanwhile (the other side answered): the buttons behind the dialog show what is possible now.
      void refreshOrders()
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      {failure ? <FormAlert message={failure} /> : null}
      {form === "price" ? (
        <>
          <Label htmlFor={ids.price}>Цена, ₽</Label>
          <Input id={ids.price} inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} />
          <Label htmlFor={ids.due}>Срок (необязательно)</Label>
          <Input id={ids.due} type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
        </>
      ) : (
        <>
          <Label htmlFor={ids.reason}>{form === "required-reason" ? "Причина" : "Причина (необязательно)"}</Label>
          <Textarea id={ids.reason} rows={3} maxLength={MAX_ORDER_REASON} value={reason} onChange={(event) => setReason(event.target.value)} />
        </>
      )}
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

/** The buttons of the steps that are the caller's now (`Order.actions`); a step that needs a price or a reason asks in a dialog. */
export function OrderSteps({ order, size = "sm" }: { order: Order; size?: "sm" | "default" }) {
  const [asking, setAsking] = useState<OrderAction | null>(null)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  if (order.actions.length === 0) return null

  const run = async (action: OrderAction) => {
    if (stepFormOf(action, order) !== "none") return setAsking(action)
    setBusy(true)
    setFailure(null)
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
                <DialogTitle>{TITLES[form]}</DialogTitle>
                <DialogDescription>{DESCRIPTIONS[form]}</DialogDescription>
              </DialogHeader>
              <StepDialog order={order} action={asking} form={form} onClose={() => setAsking(null)} />
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}
