"use client"

import { useId, useState } from "react"
import { FormAlert } from "@/components/auth/form-alert"
import { LoadFailure } from "@/components/load-failure"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
import type { components } from "@/lib/api/schema"
import { useSession } from "@/lib/auth/session"
import { useNotificationSettings } from "@/lib/cabinet-hooks"
import { useFeatures } from "@/lib/features"

type Settings = components["schemas"]["NotificationSettings"]

interface MailSwitchProps {
  label: string
  hint: string
  checked: boolean
  disabled: boolean
  onChange(next: boolean): void
}

function MailSwitch({ label, hint, checked, disabled, onChange }: MailSwitchProps) {
  const id = useId()
  return (
    <div className="flex items-start gap-3">
      <Switch id={id} className="mt-0.5" checked={checked} disabled={disabled} onCheckedChange={onChange} />
      <div className="flex flex-col gap-1">
        <Label htmlFor={id}>{label}</Label>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
    </div>
  )
}

/**
 * The e-mails the person may switch off (`getNotificationSettings`, `updateNotificationSettings`): the letter about a new unread message,
 * the letters about orders (ADR 0029) and, for a master, the daily list of new requests of the board (ADR 0064). The letters of the
 * account (the confirmation, the reset of a password) are not listed, the API sends them always. A switch is shown only while its part is
 * on in the backend: there is no such letter otherwise.
 */
export function NotificationSettings() {
  const { messaging, orders, tenders } = useFeatures()
  const { isCreator } = useSession()
  const { settings, error, isLoading, change } = useNotificationSettings(messaging || orders)
  const headingId = useId()
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  if (!messaging && !orders) return null

  const save = async (changed: Partial<Settings>) => {
    if (!settings) return
    setBusy(true)
    setFailure(null)
    try {
      // What is left out keeps the stored value, so a switch changed in another tab meanwhile stays as it is.
      const stored = await unwrap(api.PUT("/v1/me/notification-settings", { body: { newMessage: settings.newMessage, ...changed } }))
      await change(stored, { revalidate: false })
    } catch (problem) {
      setFailure(errorTextOf(problem))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2 id={headingId} className="text-lg font-semibold">
        Уведомления на почту
      </h2>
      {error ? <LoadFailure message={errorTextOf(error)} onRetry={() => change()} /> : null}
      {failure ? <FormAlert message={failure} /> : null}
      {isLoading ? <p className="text-sm text-muted-foreground">Загружаем…</p> : null}
      {settings && messaging ? (
        <MailSwitch
          label="Письмо о новом сообщении"
          hint="Придёт, если сообщение осталось непрочитанным: не чаще одного на диалог за 15 минут и без текста сообщения."
          checked={settings.newMessage}
          disabled={busy}
          onChange={(newMessage) => void save({ newMessage })}
        />
      ) : null}
      {settings && orders ? (
        <MailSwitch
          label={tenders ? "Письма о заказах и заявках" : "Письма о заказах"}
          hint={`Новый запрос или предложение, цена мастера, «Готово», отмена и завершение заказа${isCreator ? ", напоминание о сроке, отзывы о вашей витрине" : ""}${tenders ? ", отклики на ваши заявки" : ""}.`}
          checked={settings.orderUpdates ?? true}
          disabled={busy}
          onChange={(orderUpdates) => void save({ orderUpdates })}
        />
      ) : null}
      {settings && tenders && isCreator ? (
        <MailSwitch
          label="Сводка новых заявок"
          hint="Раз в день, утром: новые заявки покупателей в вашей категории и вашем городе. Если подходящих нет, письма не будет."
          checked={settings.newTenders ?? true}
          disabled={busy}
          onChange={(newTenders) => void save({ newTenders })}
        />
      ) : null}
      <p className="text-sm text-muted-foreground">Письма о подтверждении почты и сбросе пароля отключить нельзя.</p>
    </section>
  )
}
