"use client"

import { useId, useState } from "react"
import { FormAlert } from "@/components/auth/form-alert"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
import { useNotificationSettings } from "@/lib/cabinet-hooks"
import { useFeatures } from "@/lib/features"

/**
 * The e-mails the person may switch off (`getNotificationSettings`, `updateNotificationSettings`): the letter about a new unread message
 * and the letters about orders (ADR 0029). The letters of the account (the confirmation, the reset of a password) are not listed, the API
 * sends them always. A switch is shown only while its part is on in the backend: there is no such letter otherwise.
 */
export function NotificationSettings() {
  const { messaging, orders, tenders } = useFeatures()
  const { settings, error, isLoading, change } = useNotificationSettings(messaging || orders)
  const switchId = useId()
  const orderSwitchId = useId()
  const headingId = useId()
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  if (!messaging && !orders) return null

  const save = async (newMessage: boolean, orderUpdates?: boolean) => {
    setBusy(true)
    setFailure(null)
    try {
      const stored = await unwrap(api.PUT("/v1/me/notification-settings", { body: { newMessage, ...(orderUpdates === undefined ? {} : { orderUpdates }) } }))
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
      {error ? <FormAlert message={errorTextOf(error)} /> : null}
      {failure ? <FormAlert message={failure} /> : null}
      {isLoading ? <p className="text-sm text-muted-foreground">Загружаем…</p> : null}
      {settings && messaging ? (
        <div className="flex items-start gap-3">
          <Switch id={switchId} className="mt-0.5" checked={settings.newMessage} disabled={busy} onCheckedChange={(next) => void save(next)} />
          <div className="flex flex-col gap-1">
            <Label htmlFor={switchId}>Письмо о новом сообщении</Label>
            <p className="text-sm text-muted-foreground">
              Придёт, если сообщение осталось непрочитанным: не чаще одного на диалог за 15 минут и без текста сообщения.
            </p>
          </div>
        </div>
      ) : null}
      {settings && orders ? (
        <div className="flex items-start gap-3">
          <Switch
            id={orderSwitchId}
            className="mt-0.5"
            checked={settings.orderUpdates}
            disabled={busy}
            onCheckedChange={(next) => void save(settings.newMessage, next)}
          />
          <div className="flex flex-col gap-1">
            <Label htmlFor={orderSwitchId}>{tenders ? "Письма о заказах и заявках" : "Письма о заказах"}</Label>
            <p className="text-sm text-muted-foreground">Новый запрос или предложение, цена мастера, «Готово», отмена и завершение заказа, отзывы о вашей витрине{tenders ? ", отклики на ваши заявки" : ""}.</p>
          </div>
        </div>
      ) : null}
      <p className="text-sm text-muted-foreground">Письма о подтверждении почты и сбросе пароля отключить нельзя.</p>
    </section>
  )
}
