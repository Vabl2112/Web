"use client"

import { useState } from "react"
import { FormAlert } from "@/components/auth/form-alert"
import { TextField } from "@/components/auth/text-field"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
import type { MyCreatorProfile } from "@/lib/cabinet"
import { useMyProfile } from "@/lib/cabinet-hooks"
import { useFeatures } from "@/lib/features"
import { pauseDay, pauseLimits, pauseProblem } from "@/lib/order-pause"
import { todayText } from "@/lib/agreed-day"

const PATH = "/v1/me/creator-profile/order-pause"

function PauseForm({ current, onDone }: { current?: string; onDone(profile: MyCreatorProfile): Promise<void> }) {
  const [until, setUntil] = useState(current ?? "")
  const [problem, setProblem] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const limits = pauseLimits(todayText())

  const save = async () => {
    const wrong = pauseProblem(until, todayText())
    setProblem(wrong)
    if (wrong) return
    setBusy(true)
    setFailure(null)
    try {
      await onDone(await unwrap(api.PUT(PATH, { body: { until } })))
    } catch (error) {
      setFailure(errorTextOf(error))
      setBusy(false)
    }
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      {failure ? <FormAlert message={failure} /> : null}
      <TextField
        label="Снова принимаю заказы с"
        type="date"
        min={limits.min}
        max={limits.max}
        value={until}
        onChange={(event) => {
          setUntil(event.target.value)
          setProblem(null)
        }}
        error={problem ?? undefined}
      />
      <div className="flex justify-end">
        <Button type="submit" disabled={busy}>
          {busy ? "Сохраняем…" : current ? "Изменить день" : "Поставить на паузу"}
        </Button>
      </div>
    </form>
  )
}

/**
 * The pause of a master (ADR 0065), on the first page of the cabinet: whether orders are taken now, until when they are not, and the
 * button to change it. The pause ends by itself on its day. Nothing while the orders of the site are off.
 */
export function OrderPause({ profile }: { profile: MyCreatorProfile }) {
  const { orders } = useFeatures()
  const { change } = useMyProfile()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  if (!orders) return null

  const until = profile.ordersPausedUntil
  const resume = async () => {
    setBusy(true)
    setFailure(null)
    try {
      await change(await unwrap(api.DELETE(PATH)), { revalidate: false })
    } catch (error) {
      setFailure(errorTextOf(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="cabinet-pause" className="flex flex-col gap-3 rounded-xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <h3 id="cabinet-pause" className="font-semibold">
          {until ? `Заказы на паузе до ${pauseDay(until)}` : "Вы принимаете заказы"}
        </h3>
        <p className="text-sm text-muted-foreground">
          {until
            ? "Витрина видна всем, написать вам можно. В этот день пауза закончится сама."
            : "Уезжаете или много работы? Поставьте паузу: витрина останется в каталоге, а новых заказов не будет."}
        </p>
        {failure ? (
          <p role="alert" className="text-sm text-destructive">
            {failure}
          </p>
        ) : null}
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        {until ? (
          <Button type="button" size="sm" disabled={busy} onClick={() => void resume()}>
            {busy ? "Сохраняем…" : "Принимать заказы"}
          </Button>
        ) : null}
        <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
          {until ? "Изменить день" : "Взять паузу"}
        </Button>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Пауза в заказах</DialogTitle>
            <DialogDescription>
              Покупатели увидят, до какого дня вы не принимаете заказы, и смогут вам написать. Принятые заказы остаются в работе, а сводка новых
              заявок на это время остановится.
            </DialogDescription>
          </DialogHeader>
          <PauseForm
            current={until}
            onDone={async (updated) => {
              await change(updated, { revalidate: false })
              setOpen(false)
            }}
          />
        </DialogContent>
      </Dialog>
    </section>
  )
}
