"use client"

import { type ReactNode, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { FrontPagePreview } from "@/components/admin/front-page-preview"
import { FormAlert } from "@/components/auth/form-alert"
import { TextField } from "@/components/auth/text-field"
import { CheckboxField } from "@/components/cabinet/fields"
import { LoadFailure } from "@/components/load-failure"
import { Button } from "@/components/ui/button"
import { ADMIN_PREFIX } from "@/lib/admin-hooks"
import { unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { fieldTextOf } from "@/lib/api/errors"
import { useGet } from "@/lib/api/hooks"
import {
  DEFAULT_HERO,
  DEFAULT_WHY,
  type FrontPage,
  type FrontPageValues,
  SECTION_LABELS,
  type ShownFrontPage,
  frontPageRequest,
  frontPageSchema,
  frontPageValuesOf,
  heroValuesOf,
  pageOfValues,
} from "@/lib/front-page"
import { ownChangesOver } from "@/lib/own-changes"
import { useUnsavedWarning } from "@/lib/unsaved"

/** A block of the form with the way back to the texts of the web. */
function Block({ title, hint, onReset, children }: { title: string; hint?: string; onReset?(): void; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4 rounded-2xl border border-border p-4">
      <legend className="px-1 text-lg font-semibold">{title}</legend>
      {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
      {children}
      {onReset ? (
        <Button type="button" variant="outline" size="sm" className="self-start" onClick={onReset}>
          Вернуть исходные тексты
        </Button>
      ) : null}
    </fieldset>
  )
}

function Editor({ stored, onSaved }: { stored: FrontPage; onSaved(page: FrontPage): Promise<unknown> }) {
  /** What the form began with, or saved last: the changes of this window are counted from it. */
  const [base, setBase] = useState(() => frontPageValuesOf(stored))
  const [failure, setFailure] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [preview, setPreview] = useState<ShownFrontPage | null>(null)
  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<FrontPageValues>({ resolver: zodResolver(frontPageSchema), defaultValues: base })
  useUnsavedWarning(isDirty)

  const save = handleSubmit(async (values) => {
    setNote(null)
    setFailure(null)
    try {
      // Another window may have saved another block meanwhile (ADR 0084).
      const now = frontPageValuesOf(await unwrap(api.GET("/v1/front-page")))
      const own = ownChangesOver(base, values, now)
      const saved = await unwrap(api.PUT("/v1/admin/front-page", { body: frontPageRequest(own) }))
      await onSaved(saved)
      setBase(frontPageValuesOf(saved))
      reset(frontPageValuesOf(saved))
      setNote("Сохранено. Гости уже видят новую главную.")
    } catch (error) {
      setFailure(fieldTextOf(error))
    }
  })
  const change = { shouldDirty: true, shouldValidate: true } as const

  return (
    <form onSubmit={save} noValidate className="flex flex-col gap-6" aria-label="Главная страница">
      <Block title="Первый экран" onReset={() => setValue("hero", heroValuesOf(DEFAULT_HERO), change)}>
        <TextField label="Метка над заголовком" hint="Видна на планшете и компьютере." error={errors.hero?.badge?.message} {...register("hero.badge")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Заголовок" error={errors.hero?.title?.message} {...register("hero.title")} />
          <TextField label="Конец заголовка, выделен цветом" error={errors.hero?.highlight?.message} {...register("hero.highlight")} />
        </div>
        <TextField label="Описание" error={errors.hero?.description?.message} {...register("hero.description")} />
        <TextField
          label="Продолжение описания"
          hint="Телефон его не показывает. Можно оставить пустым."
          error={errors.hero?.details?.message}
          {...register("hero.details")}
        />
      </Block>

      <Block title="Почему выбирают EGG" onReset={() => setValue("why", DEFAULT_WHY, change)}>
        <TextField label="Заголовок блока" error={errors.why?.title?.message} {...register("why.title")} />
        <TextField label="Подпись под заголовком" error={errors.why?.description?.message} {...register("why.description")} />
        {DEFAULT_WHY.reasons.map((_, at) => (
          <div key={at} className="grid gap-4 sm:grid-cols-[1fr_2fr]">
            <TextField label={`Довод ${at + 1}`} error={errors.why?.reasons?.[at]?.title?.message} {...register(`why.reasons.${at}.title`)} />
            <TextField
              label={`Пояснение ${at + 1}`}
              error={errors.why?.reasons?.[at]?.description?.message}
              {...register(`why.reasons.${at}.description`)}
            />
          </div>
        ))}
      </Block>

      <Block title="Разделы" hint="Отмеченные показаны на главной. Раздел, в котором пока нечего показать, пропадает сам.">
        {SECTION_LABELS.map(([section, label]) => (
          <CheckboxField key={section} label={label} {...register(`shown.${section}`)} />
        ))}
      </Block>

      {failure ? <FormAlert message={failure} /> : null}
      {note && !isDirty ? <FormAlert tone="info" message={note} /> : null}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Сохраняем…" : "Сохранить"}
        </Button>
        <Button type="button" variant="outline" onClick={() => void handleSubmit((values) => setPreview(pageOfValues(values)))()}>
          Предпросмотр
        </Button>
      </div>
      <FrontPagePreview page={preview} onClose={() => setPreview(null)} />
    </form>
  )
}

/** The front page of a guest as the administrator edits it (ADR 0046): the texts of two blocks and the sections that are shown. */
export function FrontPageForm() {
  const { data, error, mutate } = useGet(`${ADMIN_PREFIX}front-page`, () => api.GET("/v1/front-page"), {
    shouldRetryOnError: false,
    revalidateOnFocus: false,
  })
  if (error) return <LoadFailure message={fieldTextOf(error)} onRetry={() => mutate()} />
  if (!data) return <p className="text-muted-foreground">Загружаем…</p>
  return <Editor stored={data} onSaved={(page) => mutate(page, { revalidate: false })} />
}
