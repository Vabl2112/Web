"use client"

import { useId, useState } from "react"
import Link from "@/components/link"
import { FormAlert } from "@/components/auth/form-alert"
import { AccountSettings } from "@/components/cabinet/account-settings"
import { DeviceNotifications } from "@/components/cabinet/device-notifications"
import { NotificationSettings } from "@/components/cabinet/notification-settings"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { WithCode } from "@/components/early-part"
import { errorTextOf } from "@/lib/api/errors"
import { type Account, useSession } from "@/lib/auth/session"
import { useFeatures } from "@/lib/features"
import { useOpenOrders } from "@/lib/orders-hooks"

/** What the API does when an account is deleted (`deleteMe`, AC-34); the privacy policy says the same. Only a master has a showcase to lose. */
const consequencesFor = (isCreator: boolean) => [
  "Войти в аккаунт сразу станет невозможно, все входы на всех устройствах завершатся.",
  ...(isCreator ? ["Витрина будет снята с публикации."] : []),
  "Ваши отзывы, подписки, фото в сообщениях, заявки и отклики на бирже удалятся. Останутся только заявки, по которым есть заказ.",
  isCreator
    ? "В течение 30 дней ваши имя, почта и аватар обезличатся, а тексты витрины, её позиции, работы и посты сотрутся."
    : "В течение 30 дней ваши имя, почта и аватар обезличатся.",
  "Собеседники в диалогах увидят «Удалённый пользователь», а текст сообщений у них останется.",
]

/** The orders that are not finished: the deletion does not cancel them, and the other side is left with nobody to write to. */
function OpenOrdersWarning({ onLeave }: { onLeave(): void }) {
  const { orders } = useFeatures()
  const count = useOpenOrders(orders)
  if (count === undefined || count === "0") return null
  return (
    <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm">
      <p className="font-medium">У вас есть незавершённые заказы: {count}.</p>
      <p className="mt-1 text-muted-foreground">
        Вместе с аккаунтом они не отменятся, но другая сторона уже не сможет вам написать. Сначала завершите или отмените их:{" "}
        <Link href="/cabinet/orders" onClick={onLeave} className="font-medium text-foreground underline underline-offset-4">
          открыть заказы
        </Link>
        .
      </p>
    </div>
  )
}

/** "Удалить аккаунт" with a question first: the API asks for nothing but the session, so the question is the only guard against a slip. */
function DeleteAccountButton() {
  const { deleteAccount, isCreator } = useSession()
  const checkId = useId()
  const [open, setOpen] = useState(false)
  const [understood, setUnderstood] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const change = (next: boolean) => {
    if (busy) return
    setOpen(next)
    setUnderstood(false)
    setFailure(null)
  }

  const remove = async () => {
    setBusy(true)
    setFailure(null)
    try {
      await deleteAccount()
    } catch (error) {
      setFailure(errorTextOf(error))
      setBusy(false)
    }
  }

  return (
    <>
      <Button type="button" variant="destructive" className="w-fit" onClick={() => setOpen(true)}>
        Удалить аккаунт
      </Button>
      <Dialog open={open} onOpenChange={change}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Удалить аккаунт?</DialogTitle>
            <DialogDescription>Это нельзя отменить.</DialogDescription>
          </DialogHeader>
          <OpenOrdersWarning onLeave={() => change(false)} />
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-muted-foreground">
            {consequencesFor(isCreator).map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
          <div className="flex items-start gap-3">
            <Checkbox id={checkId} checked={understood} onCheckedChange={(value) => setUnderstood(value === true)} />
            <Label htmlFor={checkId} className="block text-sm leading-snug font-normal">
              Я понимаю, что {isCreator ? "аккаунт и витрина будут удалены" : "аккаунт будет удалён"} без возможности восстановления.
            </Label>
          </div>
          {failure ? <FormAlert message={failure} /> : null}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => change(false)}>
              Не удалять
            </Button>
            <Button type="button" variant="destructive" disabled={!understood || busy} onClick={() => void remove()}>
              {busy ? "Удаляем…" : "Удалить навсегда"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** The page "Настройки" of the cabinet: the name, the address and the password, the notifications and the letters, and the deletion of the account. Everybody has it, a master or not. */
export function AccountPanel() {
  const { account, isLoading } = useSession()
  if (isLoading) return <p className="text-sm text-muted-foreground">Загружаем…</p>
  if (account === null) return null
  return (
    <WithCode>
      <Settings account={account} />
    </WithCode>
  )
}

function Settings({ account }: { account: Account }) {
  const dangerId = useId()
  return (
    <div className="flex max-w-xl flex-col gap-8">
      <h2 className="-mb-2 text-2xl font-semibold">Настройки</h2>
      <AccountSettings account={account} />
      <DeviceNotifications />
      <NotificationSettings />
      <section aria-labelledby={dangerId} className="flex flex-col gap-3 rounded-2xl border border-destructive/40 p-5">
        <h3 id={dangerId} className="text-lg font-semibold">
          Удаление аккаунта
        </h3>
        <p className="text-sm text-muted-foreground">
          Если вы больше не хотите пользоваться EGG, аккаунт можно удалить. Что при этом произойдёт, вы увидите перед подтверждением.
        </p>
        <DeleteAccountButton />
      </section>
    </div>
  )
}
