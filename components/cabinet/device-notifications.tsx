"use client"

import { useId, useState } from "react"
import { FormAlert } from "@/components/auth/form-alert"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { usePush } from "@/hooks/use-push"
import { useSession } from "@/lib/auth/session"
import { DEVICE_NOTIFICATIONS_ID } from "@/lib/cabinet"
import { useFeatures } from "@/lib/features"
import type { DeviceState } from "@/lib/push"

/** An iPhone lets a site notify only from the home screen, and nothing on the page can do that for the person. */
function HomeScreenSteps() {
  return (
    <div className="flex flex-col gap-2 text-sm">
      <p>На iPhone и iPad уведомления приходят только от сайта, который добавлен на экран «Домой»:</p>
      <ol className="flex list-decimal flex-col gap-1 pl-5">
        <li>Нажмите в браузере «Поделиться» и выберите «На экран „Домой“».</li>
        <li>Откройте EGG с экрана «Домой» и войдите.</li>
        <li>Включите уведомления здесь, в настройках.</li>
      </ol>
      <p className="text-muted-foreground">Нужна iOS 16.4 или новее.</p>
    </div>
  )
}

const WHY_NOT: Partial<Record<DeviceState, string>> = {
  denied: "Уведомления этого сайта запрещены в браузере. Разрешите их в настройках сайта (значок слева от адреса) и обновите страницу.",
  unsupported: "Этот браузер не умеет показывать уведомления. О новом вы узнаете из писем.",
}

/** «Уведомления на это устройство» (ADR 0070 of egg-backend): one switch for the browser in which the person is signed in. */
export function DeviceNotifications() {
  const { push, orders, tenders } = useFeatures()
  const { isCreator } = useSession()
  const { device, busy, failure, turnOn, turnOff } = usePush()
  const headingId = useId()
  const switchId = useId()
  const [justOn, setJustOn] = useState(false)

  if (!push) return null
  const what = ["новое сообщение", orders && "шаги заказа", tenders && "отклики на ваши заявки", isCreator && "отзывы и решения по витрине"]

  const change = async (on: boolean) => {
    const state = await (on ? turnOn() : turnOff())
    setJustOn(state === "on")
  }

  return (
    <section id={DEVICE_NOTIFICATIONS_ID} aria-labelledby={headingId} className="flex scroll-mt-24 flex-col gap-3">
      <h2 id={headingId} className="text-lg font-semibold">
        Уведомления на это устройство
      </h2>
      {failure ? <FormAlert message={failure} /> : null}
      {!device ? <p className="text-sm text-muted-foreground">Загружаем…</p> : null}
      {device?.state === "home-screen" ? <HomeScreenSteps /> : null}
      {device && WHY_NOT[device.state] ? <p className="text-sm">{WHY_NOT[device.state]}</p> : null}
      {device?.state === "on" || device?.state === "off" ? (
        <div className="flex items-start gap-3">
          <Switch id={switchId} className="mt-0.5" checked={device.state === "on"} disabled={busy} onCheckedChange={(on) => void change(on)} />
          <div className="flex flex-col gap-1">
            <Label htmlFor={switchId}>Показывать уведомления</Label>
            <p className="text-sm text-muted-foreground">
              Придут, даже когда сайт закрыт: {what.filter(Boolean).join(", ")}. Текста сообщений в них нет.
            </p>
          </div>
        </div>
      ) : null}
      {justOn ? (
        <FormAlert
          tone="info"
          message="Первое уведомление уже отправлено. Если за минуту оно не появилось, проверьте в настройках устройства, разрешены ли уведомления вашему браузеру."
        />
      ) : null}
      <p className="text-sm text-muted-foreground">Письма приходят как раньше: уведомление может и не дойти.</p>
    </section>
  )
}
