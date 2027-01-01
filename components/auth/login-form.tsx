"use client"

import { useState } from "react"
import Link from "@/components/link"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react"
import { useForm } from "react-hook-form"
import { EarlyForm, keepTyped, useCodeReady } from "@/components/auth/early-form"
import { FormAlert } from "@/components/auth/form-alert"
import { TextField } from "@/components/auth/text-field"
import { WriteToTeam } from "@/components/beta-feedback"
import { Button } from "@/components/ui/button"
import { api, withReturnTo } from "@/lib/api/client"
import { ApiError, errorTextOf } from "@/lib/api/errors"
import { unwrap } from "@/lib/api/hooks"
import { type LoginValues, loginSchema } from "@/lib/auth/schemas"
import { useSession } from "@/lib/auth/session"

/**
 * Sign in, as the form of the first web: the fields with icons, "Забыли пароль?" on the line of the password, the button that shows it,
 * and "Нет аккаунта?" under the form. `returnTo` is a path of this site (the page made it safe), the person goes there afterwards.
 */
export function LoginForm({ returnTo }: { returnTo: string }) {
  const router = useRouter()
  const { signedIn } = useSession()
  const ready = useCodeReady()
  const [failure, setFailure] = useState<string | null>(null)
  /** Who is suspended cannot get in to ask why: the letter to the team is the only way (ADR 0083). */
  const [suspended, setSuspended] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } })

  const submit = handleSubmit(async (values) => {
    setFailure(null)
    setSuspended(false)
    try {
      const account = await unwrap(api.POST("/v1/auth/login", { body: values }))
      await signedIn(account)
      router.replace(returnTo)
    } catch (error) {
      setFailure(errorTextOf(error))
      setSuspended(error instanceof ApiError && error.code === "ACCOUNT_SUSPENDED")
    }
  })

  return (
    <div className="flex flex-col gap-8">
      <EarlyForm onSubmit={submit} className="flex flex-col gap-6">
        {failure ? <FormAlert message={failure} /> : null}
        {suspended ? <WriteToTeam className="touch-area w-fit cursor-pointer text-sm underline underline-offset-4">Написать команде сайта</WriteToTeam> : null}
        <TextField
          label="Почта"
          icon={Mail}
          type="email"
          placeholder="name@example.com"
          autoComplete="email"
          className="h-12"
          error={errors.email?.message}
          {...keepTyped(register("email"))}
        />
        <TextField
          label="Пароль"
          icon={Lock}
          type={showPassword ? "text" : "password"}
          placeholder="Введите пароль"
          autoComplete="current-password"
          className="h-12"
          labelAside={
            <Link href="/forgot-password" className="touch-area text-sm text-muted-foreground transition-colors hover:text-foreground">
              Забыли пароль?
            </Link>
          }
          end={
            <button
              type="button"
              onClick={() => setShowPassword((shown) => !shown)}
              aria-label={showPassword ? "Скрыть символы" : "Показать символы"}
              aria-pressed={showPassword}
              className="touch-area pointer-coarse:min-w-8 flex size-6 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
            >
              {showPassword ? <EyeOff aria-hidden className="size-5" /> : <Eye aria-hidden className="size-5" />}
            </button>
          }
          error={errors.password?.message}
          {...keepTyped(register("password"))}
        />
        <Button type="submit" disabled={!ready || isSubmitting} className="h-12 w-full gap-2 text-base">
          {isSubmitting ? (
            <>
              <Loader2 aria-hidden className="size-5 animate-spin" />
              Входим…
            </>
          ) : (
            <>
              Войти
              <ArrowRight aria-hidden className="size-5" />
            </>
          )}
        </Button>
      </EarlyForm>
      <p className="text-center text-sm text-muted-foreground">
        Нет аккаунта?{" "}
        <Link href={withReturnTo("/register", returnTo)} className="font-medium text-foreground underline-offset-4 hover:underline">
          Зарегистрироваться
        </Link>
      </p>
    </div>
  )
}
