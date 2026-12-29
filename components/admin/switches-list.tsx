"use client"

import { useId, useState } from "react"
import { NoAccess } from "@/components/admin/no-access"
import { FormAlert } from "@/components/auth/form-alert"
import { LoadFailure } from "@/components/load-failure"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { ADMIN_PREFIX } from "@/lib/admin-hooks"
import { unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
import { useGet } from "@/lib/api/hooks"
import { useRefreshFeatures } from "@/lib/features"
import { type AdminSwitch, SWITCH_TEXTS } from "@/lib/switches"

function SwitchRow({ item, onChange }: { item: AdminSwitch; onChange(enabled: boolean): Promise<void> }) {
  const texts = SWITCH_TEXTS[item.name]
  const id = useId()
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const change = async (enabled: boolean) => {
    setAsking(false)
    setBusy(true)
    setFailure(null)
    try {
      await onChange(enabled)
    } catch (error) {
      setFailure(errorTextOf(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <Switch
          id={id}
          className="mt-0.5"
          checked={item.enabled}
          disabled={busy || !item.ready}
          aria-describedby={`${id}-about`}
          onCheckedChange={(next) => (next ? void change(true) : setAsking(true))}
        />
        <div className="flex flex-col gap-1">
          <Label htmlFor={id}>{texts.label}</Label>
          <p id={`${id}-about`} className="text-sm text-muted-foreground">
            {item.ready ? texts.about : texts.missing}
          </p>
        </div>
      </div>
      {failure ? <FormAlert message={failure} /> : null}
      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Выключить: {texts.label.charAt(0).toLowerCase() + texts.label.slice(1)}?</DialogTitle>
            <DialogDescription>{texts.off}</DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setAsking(false)}>
              Отмена
            </Button>
            <Button type="button" variant="destructive" onClick={() => void change(false)}>
              Выключить
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </li>
  )
}

/** The features of the service with their switches (ADR 0045): on at once, off after a question, since everybody will notice. */
export function SwitchesList() {
  const { data, error, mutate } = useGet(`${ADMIN_PREFIX}switches`, () => api.GET("/v1/admin/switches"))
  const refreshFeatures = useRefreshFeatures()
  if (error?.status === 401 || error?.status === 403) return <NoAccess />
  if (error) return <LoadFailure message={errorTextOf(error)} onRetry={() => mutate()} />
  if (!data) return <p className="text-muted-foreground">Загружаем…</p>

  const change = async (name: AdminSwitch["name"], enabled: boolean) => {
    const stored = await unwrap(api.PUT("/v1/admin/switches/{name}", { params: { path: { name } }, body: { enabled } }))
    // Read again as well: another switch may depend on this one (the board needs the orders, ADR 0047).
    await mutate({ items: data.items.map((item) => (item.name === name ? stored : item)) }, { revalidate: true })
    // The header and the menus of this very page show or hide the part too.
    await refreshFeatures()
  }

  return (
    <ul aria-label="Функции" className="divide-y divide-border rounded-2xl border border-border">
      {data.items.map((item) => (
        <SwitchRow key={item.name} item={item} onChange={(enabled) => change(item.name, enabled)} />
      ))}
    </ul>
  )
}
