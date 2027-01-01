"use client"

import { type ReactNode, useState } from "react"
import Link from "@/components/link"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { FormAlert } from "@/components/auth/form-alert"
import { TextField } from "@/components/auth/text-field"
import { CategoriesPending } from "@/components/cabinet/categories-pending"
import { SelectField } from "@/components/cabinet/fields"
import { LoadFailure } from "@/components/load-failure"
import { WhileMessaging } from "@/components/messaging/while-messaging"
import { Button } from "@/components/ui/button"
import { unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { ApiError, errorTextOf } from "@/lib/api/errors"
import { useSession } from "@/lib/auth/session"
import type { MyCreatorProfile } from "@/lib/cabinet"
import { type BecomeCreatorValues, becomeCreatorSchema } from "@/lib/cabinet-schemas"
import { refreshCabinet, useCategories, useMyProfile } from "@/lib/cabinet-hooks"
import { applyFieldErrors } from "@/lib/form-errors"

/** The name of the showcase and its category, with which the showcase is created (ADR 0041); the name starts as the name of the account. */
function BecomeCreatorForm({ name, unconfirmed }: { name: string; unconfirmed: boolean }) {
  const router = useRouter()
  const { refresh } = useSession()
  const { change } = useMyProfile()
  const categories = useCategories()
  const [failure, setFailure] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<BecomeCreatorValues>({ resolver: zodResolver(becomeCreatorSchema), defaultValues: { displayName: name, categoryId: "" } })

  const create = handleSubmit(async ({ displayName, categoryId }) => {
    setFailure(null)
    try {
      const created = await unwrap(api.POST("/v1/me/creator-profile", { body: { displayName, categoryId } }))
      await change(created, { revalidate: false })
      await refreshCabinet()
      // The account has the role CREATOR now: the header (the link of the messages, the menu) must see it without a reload.
      await refresh()
      router.push("/cabinet")
    } catch (error) {
      const shown = error instanceof ApiError && applyFieldErrors(error, setError, { displayName: "displayName", categoryId: "categoryId" })
      setFailure(shown ? null : errorTextOf(error))
    }
  })

  if (categories.length === 0) return <CategoriesPending />
  return (
    <form onSubmit={create} noValidate className="flex flex-col gap-4">
      {failure ? <FormAlert message={failure} /> : null}
      <TextField
        label="Название витрины"
        hint="Ваше имя или название студии, как его увидят покупатели. Его можно поменять потом."
        disabled={unconfirmed}
        error={errors.displayName?.message}
        {...register("displayName")}
      />
      <SelectField
        label="Категория"
        placeholder="Выберите категорию"
        hint="Чем вы занимаетесь больше всего: по категории вас найдут в каталоге."
        options={categories.map((category) => ({ value: category.id, label: category.name }))}
        disabled={unconfirmed}
        error={errors.categoryId?.message}
        {...register("categoryId")}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={isSubmitting || unconfirmed}>
          {isSubmitting ? "Создаём…" : "Создать витрину"}
        </Button>
        {unconfirmed ? (
          <Button asChild variant="outline">
            <Link href="/verify-email">Подтвердить почту</Link>
          </Button>
        ) : null}
      </div>
    </form>
  )
}

/** For a person who has no showcase yet: the name and the category create a draft (it needs a confirmed e-mail), then the overview leads on. */
export function BecomeCreator() {
  const { account } = useSession()
  const unconfirmed = account !== null && !account.emailVerified

  return (
    <div className="flex max-w-xl flex-col gap-4 rounded-xl border border-border p-6">
      <h2 className="text-xl font-semibold">Станьте мастером</h2>
      <p className="text-muted-foreground">
        Создайте витрину: расскажите о себе, добавьте работы и позиции. После проверки её увидят все
        <WhileMessaging>, а покупатели смогут вам написать</WhileMessaging>.
      </p>
      {unconfirmed ? (
        <FormAlert
          tone="info"
          message="Чтобы создать витрину, сначала подтвердите адрес почты: ссылка в письме, которое мы отправили при регистрации."
        />
      ) : null}
      {account !== null ? <BecomeCreatorForm name={account.name} unconfirmed={unconfirmed} /> : null}
    </div>
  )
}

/** The pages of the cabinet show their content for a person with a showcase and the invitation to create one for everybody else. */
export function CreatorGate({ children }: { children: (profile: MyCreatorProfile) => ReactNode }) {
  const { profile, isLoading, notCreator, error, change } = useMyProfile()
  if (isLoading) return <p className="text-sm text-muted-foreground">Загружаем…</p>
  if (notCreator) return <BecomeCreator />
  if (!profile) return <LoadFailure message={errorTextOf(error)} onRetry={() => change()} />
  return <>{children(profile)}</>
}
