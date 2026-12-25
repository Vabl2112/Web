"use client"

import { useEffect, useRef, useState } from "react"
import Link from "@/components/link"
import { FormAlert } from "@/components/auth/form-alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { api, withReturnTo } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
import { expectOk } from "@/lib/api/hooks"
import { forgetReturnTo, keepReturnTo, keptReturnTo } from "@/lib/auth/return-to"
import { useSession } from "@/lib/auth/session"

type Phase = { kind: "idle" } | { kind: "working" } | { kind: "done" } | { kind: "failed"; message: string }
type Resend = { kind: "idle" } | { kind: "working" } | { kind: "sent" } | { kind: "failed"; message: string }

/** The 6 digits of the letter, whatever the person typed or pasted around them (spaces, a dash). */
export function codeOf(typed: string): string {
  return typed.replace(/\D/g, "").slice(0, 6)
}

/** The code of the confirmation letter (ADR 0027), typed where the person registered; the session then knows the address is confirmed. */
function CodeForm({ onConfirmed }: { onConfirmed(): Promise<unknown> }) {
  const [code, setCode] = useState("")
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const confirm = async () => {
    if (code.length !== 6) return setFailure("В коде 6 цифр.")
    setBusy(true)
    setFailure(null)
    try {
      await expectOk(api.POST("/v1/auth/verify-email/code", { body: { code } }))
      await onConfirmed()
    } catch (error) {
      setFailure(errorTextOf(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        void confirm()
      }}
    >
      {failure ? <FormAlert message={failure} /> : null}
      <Label htmlFor="email-code">Код из письма</Label>
      <div className="flex gap-2">
        <Input
          id="email-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="000000"
          className="text-lg tracking-[0.3em]"
          value={code}
          onChange={(event) => setCode(codeOf(event.target.value))}
        />
        <Button type="submit" disabled={busy}>
          {busy ? "Проверяем…" : "Подтвердить"}
        </Button>
      </div>
    </form>
  )
}

/**
 * The page of the link in the confirmation letter. With a token it confirms the address at once (the token is spent once, so the
 * call is made once even when React starts the effect twice). Without a token it is the page after registration: "look in your
 * mail", with the field for the code of the letter (ADR 0027) and a button for another letter; it then leads on to `returnTo`, where the
 * person was going when they registered. The link of the letter opens a page that knows nothing of it, so the path is kept in the browser
 * until the address is confirmed.
 */
export function VerifyEmail({ token, returnTo }: { token?: string; returnTo: string }) {
  const { account, isGuest, refresh } = useSession()
  const [phase, setPhase] = useState<Phase>(token ? { kind: "working" } : { kind: "idle" })
  const [resend, setResend] = useState<Resend>({ kind: "idle" })
  const [kept, setKept] = useState("/")
  const started = useRef(false)

  useEffect(() => {
    if (returnTo !== "/") keepReturnTo(returnTo)
    // What the browser keeps is known only here, not on the server.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the storage of the browser
    else setKept(keptReturnTo())
  }, [returnTo])

  useEffect(() => {
    if (!token || started.current) return
    started.current = true
    const verify = async () => {
      try {
        await expectOk(api.POST("/v1/auth/verify-email", { body: { token } }))
      } catch (error) {
        setPhase({ kind: "failed", message: errorTextOf(error) })
        return
      }
      setPhase({ kind: "done" })
      refresh().catch(() => undefined)
    }
    void verify()
  }, [token, refresh])

  const sendAgain = async () => {
    setResend({ kind: "working" })
    try {
      await expectOk(api.POST("/v1/auth/resend-verification"))
      setResend({ kind: "sent" })
    } catch (error) {
      setResend({ kind: "failed", message: errorTextOf(error) })
    }
  }

  if (phase.kind === "working") return <p className="text-sm text-muted-foreground">Подтверждаем адрес…</p>

  if (phase.kind === "done" || (token === undefined && account?.emailVerified)) {
    const destination = returnTo === "/" ? kept : returnTo
    const onward = destination === "/" ? { href: "/cabinet", label: "Перейти в кабинет" } : { href: destination, label: "Продолжить" }
    return (
      <div className="flex flex-col gap-4">
        <FormAlert tone="info" message="Адрес почты подтверждён." />
        <Button asChild>
          <Link href={isGuest ? withReturnTo("/login", destination) : onward.href} onClick={forgetReturnTo}>
            {isGuest ? "Войти" : onward.label}
          </Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {phase.kind === "failed" ? (
        <FormAlert message={phase.message} />
      ) : (
        <p className="text-sm text-muted-foreground">
          Мы отправили письмо с кодом и ссылкой для подтверждения адреса{account ? <strong className="font-medium text-foreground"> {account.email}</strong> : null}. Введите код
          или откройте ссылку: они действуют 24 часа. Если письма нет, загляните в «Спам».
        </p>
      )}
      {account && token === undefined ? <CodeForm onConfirmed={refresh} /> : null}
      {resend.kind === "sent" ? (
        <FormAlert tone="info" message="Новое письмо отправлено. Код из прежних писем больше не действует, введите код из нового." />
      ) : null}
      {resend.kind === "failed" ? <FormAlert message={resend.message} /> : null}
      {account ? (
        <Button variant="outline" onClick={sendAgain} disabled={resend.kind === "working"}>
          {resend.kind === "working" ? "Отправляем…" : "Отправить письмо ещё раз"}
        </Button>
      ) : (
        <Button asChild variant="outline">
          <Link href={withReturnTo("/login", withReturnTo("/verify-email", returnTo))}>Войти, чтобы отправить письмо ещё раз</Link>
        </Button>
      )}
    </div>
  )
}
