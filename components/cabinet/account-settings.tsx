"use client"

import { type ReactNode, useEffect, useId, useRef, useState } from "react"
import Link from "@/components/link"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { FormAlert } from "@/components/auth/form-alert"
import { TextField } from "@/components/auth/text-field"
import { codeOf } from "@/components/auth/verify-email"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { api } from "@/lib/api/client"
import { ApiError, errorTextOf, fieldErrorsOf } from "@/lib/api/errors"
import { expectOk, unwrap } from "@/lib/api/hooks"
import {
  type ChangeEmailValues,
  type ChangePasswordValues,
  type NameValues,
  changeEmailSchema,
  changePasswordSchema,
  MIN_PASSWORD_LENGTH,
  nameSchema,
} from "@/lib/auth/schemas"
import { type Account, useSession } from "@/lib/auth/session"

const codeOfError = (error: unknown) => (error instanceof ApiError ? error.code : undefined)

/** One line of the settings: what it is, its value, the button that opens its form, and the form in place of the button. */
function Setting({
  label,
  value,
  action,
  open,
  onOpen,
  children,
}: {
  label: string
  value: ReactNode
  /** The words of the button for a screen reader, such as "Изменить имя": three buttons "Изменить" would not say which is which. */
  action: string
  open: boolean
  onOpen(): void
  children: ReactNode
}) {
  // The button goes away while the form is open; when the form closes, the keyboard comes back to it instead of to the top of the page.
  const button = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(open)
  useEffect(() => {
    if (wasOpen.current && !open) button.current?.focus()
    wasOpen.current = open
  }, [open])
  return (
    <div className="flex flex-col gap-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-sm text-muted-foreground">{label}</span>
          <div className="break-words">{value}</div>
        </div>
        {open ? null : (
          <Button ref={button} type="button" variant="outline" size="sm" aria-label={action} onClick={onOpen}>
            Изменить
          </Button>
        )}
      </div>
      {children}
    </div>
  )
}

function FormButtons({ busy, label, onCancel }: { busy: boolean; label: string; onCancel(): void }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="submit" disabled={busy}>
        {busy ? "Сохраняем…" : label}
      </Button>
      <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>
        Отмена
      </Button>
    </div>
  )
}

/** The name changes at once, under the rules of registration. */
function NameSetting({ account }: { account: Account }) {
  const { changed } = useSession()
  const [open, setOpen] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    reset,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<NameValues>({ resolver: zodResolver(nameSchema), defaultValues: { name: account.name } })
  useEffect(() => {
    if (open) setFocus("name")
  }, [open, setFocus])

  const close = () => {
    setOpen(false)
    setFailure(null)
  }

  const submit = handleSubmit(async ({ name }) => {
    setFailure(null)
    try {
      const saved = await unwrap(api.PUT("/v1/me/name", { body: { name } }))
      await changed(saved)
      reset({ name: saved.name })
      close()
    } catch (error) {
      const nameError = error instanceof ApiError ? fieldErrorsOf(error).name : undefined
      if (nameError !== undefined) return setError("name", { message: nameError })
      setFailure(errorTextOf(error))
    }
  })

  return (
    <Setting
      label="Имя"
      value={account.name}
      action="Изменить имя"
      open={open}
      onOpen={() => {
        reset({ name: account.name })
        setOpen(true)
      }}
    >
      {open ? (
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          {failure ? <FormAlert message={failure} /> : null}
          <TextField
            label="Новое имя"
            autoComplete="name"
            hint="Его видят мастера и покупатели в переписке. Имя витрины меняется отдельно."
            error={errors.name?.message}
            {...register("name")}
          />
          <FormButtons busy={isSubmitting} label="Сохранить имя" onCancel={close} />
        </form>
      ) : null}
    </Setting>
  )
}

/** A new password needs the current one; the other sessions end, this one stays. */
function PasswordSetting() {
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const empty = { current: "", password: "", repeat: "" }
  const {
    register,
    handleSubmit,
    reset,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordValues>({ resolver: zodResolver(changePasswordSchema), defaultValues: empty })
  useEffect(() => {
    if (open) setFocus("current")
  }, [open, setFocus])

  const close = () => {
    setOpen(false)
    setFailure(null)
    reset(empty)
  }

  const submit = handleSubmit(async ({ current, password }) => {
    setFailure(null)
    try {
      await expectOk(api.POST("/v1/me/password", { body: { currentPassword: current, newPassword: password } }))
      close()
      setDone(true)
    } catch (error) {
      if (codeOfError(error) === "PASSWORD_INCORRECT") return setError("current", { message: errorTextOf(error) })
      const passwordError = error instanceof ApiError ? fieldErrorsOf(error).newPassword : undefined
      if (passwordError !== undefined) return setError("password", { message: passwordError })
      setFailure(errorTextOf(error))
    }
  })

  return (
    <Setting
      label="Пароль"
      value={
        <>
          <span aria-hidden>••••••••••</span>
          <span className="sr-only">скрыт</span>
        </>
      }
      action="Изменить пароль"
      open={open}
      onOpen={() => {
        setDone(false)
        setOpen(true)
      }}
    >
      {done ? <FormAlert tone="info" message="Пароль изменён. Входы на других устройствах завершены, письмо об этом ушло на вашу почту." /> : null}
      {open ? (
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          {failure ? <FormAlert message={failure} /> : null}
          <TextField
            label="Текущий пароль"
            type="password"
            autoComplete="current-password"
            labelAside={
              <Link href="/forgot-password" className="text-sm underline underline-offset-4">
                Не помню пароль
              </Link>
            }
            error={errors.current?.message}
            {...register("current")}
          />
          <TextField
            label="Новый пароль"
            type="password"
            autoComplete="new-password"
            hint={`Не короче ${MIN_PASSWORD_LENGTH} символов. Входы на других устройствах завершатся.`}
            error={errors.password?.message}
            {...register("password")}
          />
          <TextField label="Повторите новый пароль" type="password" autoComplete="new-password" error={errors.repeat?.message} {...register("repeat")} />
          <FormButtons busy={isSubmitting} label="Сохранить пароль" onCancel={close} />
        </form>
      ) : null}
    </Setting>
  )
}

/** The new address and the current password; the code goes to the new address, which takes effect only with it. */
function EmailRequestForm({ initial, onSent, onCancel }: { initial: string; onSent(): void; onCancel(): void }) {
  const { changed } = useSession()
  const [failure, setFailure] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<ChangeEmailValues>({ resolver: zodResolver(changeEmailSchema), defaultValues: { email: initial, current: "" } })
  useEffect(() => setFocus(initial === "" ? "email" : "current"), [initial, setFocus])

  const submit = handleSubmit(async ({ email, current }) => {
    setFailure(null)
    try {
      await changed(await unwrap(api.POST("/v1/me/email", { body: { newEmail: email, currentPassword: current } })))
      onSent()
    } catch (error) {
      const code = codeOfError(error)
      if (code === "PASSWORD_INCORRECT") return setError("current", { message: errorTextOf(error) })
      if (code === "EMAIL_TAKEN" || code === "EMAIL_UNCHANGED") return setError("email", { message: errorTextOf(error) })
      const emailError = error instanceof ApiError ? fieldErrorsOf(error).newEmail : undefined
      if (emailError !== undefined) return setError("email", { message: "Проверьте адрес почты." })
      setFailure(errorTextOf(error))
    }
  })

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {failure ? <FormAlert message={failure} /> : null}
      <TextField label="Новый адрес" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
      <TextField
        label="Текущий пароль"
        type="password"
        autoComplete="current-password"
        hint="На новый адрес придёт код. До подтверждения вход и письма остаются на прежнем адресе."
        error={errors.current?.message}
        {...register("current")}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Отправляем…" : "Получить код"}
        </Button>
        <Button type="button" variant="ghost" disabled={isSubmitting} onClick={onCancel}>
          Отмена
        </Button>
      </div>
    </form>
  )
}

/** The code of the mail to the new address, or the cancellation of the change. */
function EmailConfirmForm({
  pending,
  focus,
  onResend,
  onConfirmed,
}: {
  pending: string
  /** Right after the code was sent the keyboard goes to its field; a change found waiting when the page opens takes no focus. */
  focus: boolean
  onResend(): void
  onConfirmed(): void
}) {
  const { changed, refresh } = useSession()
  const fieldId = useId()
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (focus) field.current?.focus()
  }, [focus])
  const [code, setCode] = useState("")
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    setFailure(null)
    try {
      await work()
    } catch (error) {
      setFailure(errorTextOf(error))
      if (codeOfError(error) === "NO_EMAIL_CHANGE") await refresh()
    } finally {
      setBusy(false)
    }
  }

  const confirm = () => {
    if (code.length !== 6) return setFailure("В коде 6 цифр.")
    return run(async () => {
      await changed(await unwrap(api.POST("/v1/me/email/confirm", { body: { code } })))
      onConfirmed()
    })
  }

  const cancel = () =>
    run(async () => {
      await expectOk(api.DELETE("/v1/me/email"))
      await refresh()
    })

  return (
    <div className="flex flex-col gap-3 rounded-xl bg-muted/50 p-4">
      <p className="text-sm">
        Новый адрес <span className="font-medium break-all">{pending}</span> ждёт подтверждения. Мы отправили на него код, он действует 24 часа. До
        подтверждения входите с прежним адресом.
      </p>
      {failure ? <FormAlert message={failure} /> : null}
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          void confirm()
        }}
      >
        <Label htmlFor={fieldId}>Код из письма</Label>
        <div className="flex flex-wrap gap-2">
          <Input
            ref={field}
            id={fieldId}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="000000"
            className="w-40 text-lg tracking-[0.3em]"
            value={code}
            onChange={(event) => setCode(codeOf(event.target.value))}
          />
          <Button type="submit" disabled={busy}>
            {busy ? "Проверяем…" : "Подтвердить адрес"}
          </Button>
        </div>
      </form>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="link" className="h-auto px-0" disabled={busy} onClick={onResend}>
          Отправить код ещё раз
        </Button>
        <Button type="button" variant="link" className="h-auto px-0 text-muted-foreground" disabled={busy} onClick={() => void cancel()}>
          Отменить смену адреса
        </Button>
      </div>
    </div>
  )
}

/** The address changes in two steps (ADR 0040 of the backend): a code to the new address, then the code here. */
function EmailSetting({ account }: { account: Account }) {
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState(false)
  const [sent, setSent] = useState(false)
  const pending = account.pendingEmail

  return (
    <Setting
      label="Почта"
      value={
        <>
          {account.email}{" "}
          {account.emailVerified ? (
            <span className="text-sm text-muted-foreground">(подтверждена)</span>
          ) : (
            <Link href="/verify-email" className="text-sm underline underline-offset-4">
              подтвердить
            </Link>
          )}
        </>
      }
      action="Изменить почту"
      open={open || pending !== undefined}
      onOpen={() => {
        setDone(false)
        setOpen(true)
      }}
    >
      {done ? <FormAlert tone="info" message="Адрес изменён. Теперь входите с ним, письма тоже будут приходить на него." /> : null}
      {open ? (
        <EmailRequestForm
          initial={pending ?? ""}
          onSent={() => {
            setSent(true)
            setOpen(false)
          }}
          onCancel={() => setOpen(false)}
        />
      ) : pending !== undefined ? (
        <EmailConfirmForm
          pending={pending}
          focus={sent}
          onResend={() => setOpen(true)}
          onConfirmed={() => {
            setSent(false)
            setDone(true)
          }}
        />
      ) : null}
    </Setting>
  )
}

/** The name, the address and the password of the account, each with its own form (ADR 0040 of the backend). */
export function AccountSettings({ account }: { account: Account }) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2 id={headingId} className="text-lg font-semibold">
        Данные аккаунта
      </h2>
      <div className="divide-y rounded-2xl border">
        <NameSetting account={account} />
        <EmailSetting account={account} />
        <PasswordSetting />
      </div>
    </section>
  )
}
