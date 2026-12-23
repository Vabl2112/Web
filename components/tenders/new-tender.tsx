"use client"

import { type FormEvent, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { X } from "lucide-react"
import { FormAlert } from "@/components/auth/form-alert"
import { TextField } from "@/components/auth/text-field"
import { CityField } from "@/components/cabinet/city-field"
import { SelectField, TextAreaField } from "@/components/cabinet/fields"
import { UploadButton } from "@/components/cabinet/upload-button"
import { EggImage } from "@/components/egg-image"
import { TendersGate } from "@/components/tenders/tenders-gate"
import { Button } from "@/components/ui/button"
import { unwrap } from "@/lib/api/answers"
import { api, withReturnTo } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
import { useSession } from "@/lib/auth/session"
import { useCategories } from "@/lib/cabinet-hooks"
import type { City } from "@/lib/catalog"
import { type MediaUpload, imageFileProblem, uploadImage } from "@/lib/media"
import {
  type FormErrors,
  MAX_TENDER_PHOTOS,
  MAX_TENDER_TEXT,
  MAX_TENDER_TITLE,
  TENDERS_PATH,
  type TenderForm,
  checkTender,
  tenderErrorText,
  tendersHref,
  todayText,
} from "@/lib/tenders"
import { refreshTenders } from "@/lib/tenders-hooks"
import { useUnsavedWarning } from "@/lib/unsaved"

const EMPTY: TenderForm = { title: "", text: "", categoryId: "", budget: "", wantedBy: "" }

interface PhotosProps {
  photos: MediaUpload[]
  onChange(photos: MediaUpload[]): void
  busy: boolean
  onBusy(busy: boolean): void
}

/** The examples of what is wanted: they are uploaded as they are chosen and shown at once; any of them can be taken away. */
function Photos({ photos, onChange, busy, onBusy }: PhotosProps) {
  const [failure, setFailure] = useState<string | null>(null)

  const add = async (files: File[]) => {
    const fitting = files.slice(0, MAX_TENDER_PHOTOS - photos.length)
    const problem = fitting.map(imageFileProblem).find((found) => found !== null)
    if (problem) return setFailure(problem)
    setFailure(files.length > fitting.length ? `Не больше ${MAX_TENDER_PHOTOS} фото: лишние не добавлены.` : null)
    onBusy(true)
    const added = [...photos]
    try {
      for (const file of fitting) {
        added.push(await uploadImage(file))
        onChange([...added])
      }
    } catch (error) {
      setFailure(errorTextOf(error))
    } finally {
      onBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm leading-none font-medium">Фото-примеры (необязательно)</span>
      {photos.length > 0 ? (
        <ul aria-label="Выбранные фото" className="flex flex-wrap gap-2">
          {photos.map((photo, at) => (
            <li key={photo.id} className="relative">
              <EggImage image={photo.image} alt={`Фото ${at + 1}`} sizes="96px" className="size-24 rounded-lg border border-border object-cover" />
              <Button
                type="button"
                variant="secondary"
                size="icon"
                className="absolute top-1 right-1 size-7 rounded-full"
                aria-label={`Убрать фото ${at + 1}`}
                disabled={busy}
                onClick={() => onChange(photos.filter(({ id }) => id !== photo.id))}
              >
                <X aria-hidden className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <div>
        <UploadButton label="Добавить фото" busy={busy} disabled={photos.length >= MAX_TENDER_PHOTOS} onFiles={(files) => void add(files)} />
      </div>
      <p className="text-sm text-muted-foreground">До {MAX_TENDER_PHOTOS} фото: что понравилось, эскиз, место для вещи.</p>
      {failure ? <FormAlert message={failure} /> : null}
    </div>
  )
}

function NewTenderForm() {
  const router = useRouter()
  const categories = useCategories()
  const [form, setForm] = useState(EMPTY)
  const [city, setCity] = useState<City | null>(null)
  const [photos, setPhotos] = useState<MediaUpload[]>([])
  const [errors, setErrors] = useState<FormErrors<TenderForm>>({})
  const [failure, setFailure] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [published, setPublished] = useState(false)
  useUnsavedWarning(!published && (photos.length > 0 || city !== null || Object.values(form).some((value) => value !== "")))

  const change = (key: keyof TenderForm) => (event: { target: { value: string } }) => {
    setForm((current) => ({ ...current, [key]: event.target.value }))
    setErrors((current) => ({ ...current, [key]: undefined }))
  }

  const publish = async (event: FormEvent) => {
    event.preventDefault()
    const checked = checkTender(
      form,
      city?.id,
      photos.map((photo) => photo.id),
    )
    if ("errors" in checked) {
      setErrors(checked.errors)
      return setFailure("Проверьте отмеченные поля.")
    }
    setErrors({})
    setFailure(null)
    setBusy(true)
    try {
      const tender = await unwrap(api.POST("/v1/tenders", { body: checked.input }))
      setPublished(true)
      await refreshTenders()
      router.push(`${TENDERS_PATH}/${tender.id}`)
    } catch (error) {
      setFailure(tenderErrorText(error, "publish"))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={(event) => void publish(event)} noValidate className="flex max-w-xl flex-col gap-5">
      {failure ? <FormAlert message={failure} /> : null}
      <TextField label="Что вам нужно" hint="Одной строкой, например «Шесть тарелок на свадьбу»." maxLength={MAX_TENDER_TITLE} value={form.title} onChange={change("title")} error={errors.title} />
      <TextAreaField
        label="Подробности"
        hint="Размер, материал, количество, что важно. Телефон и адрес не пишите: заявку видят все мастера. Их можно сообщить выбранному мастеру в переписке."
        rows={6}
        maxLength={MAX_TENDER_TEXT}
        value={form.text}
        onChange={change("text")}
        error={errors.text}
      />
      <SelectField
        label="Категория"
        placeholder="Выберите категорию"
        options={categories.map((category) => ({ value: category.id, label: category.name }))}
        value={form.categoryId}
        onChange={change("categoryId")}
        error={errors.categoryId}
      />
      <div className="flex flex-col gap-2">
        <CityField value={city} onChange={setCity} />
        <p className="text-sm text-muted-foreground">Не указывайте, если подойдёт мастер из любого города.</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Бюджет до, ₽ (необязательно)" inputMode="decimal" value={form.budget} onChange={change("budget")} error={errors.budget} />
        <TextField label="Желаемая дата (необязательно)" type="date" min={todayText()} value={form.wantedBy} onChange={change("wantedBy")} error={errors.wantedBy} />
      </div>
      <Photos photos={photos} onChange={setPhotos} busy={uploading} onBusy={setUploading} />
      <p className="rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">
        Заявку сразу увидят мастера с опубликованной витриной. Изменить её нельзя, но можно закрыть и разместить новую. Она открыта 30 дней.
      </p>
      <Button type="submit" className="w-fit" disabled={busy || uploading}>
        {busy ? "Размещаем…" : "Разместить заявку"}
      </Button>
    </form>
  )
}

/** The form of a new request (ADR 0047); a person whose address is not confirmed is told to confirm it before filling anything in. */
export function NewTender() {
  const { account } = useSession()
  return (
    <TendersGate>
      <section className="flex flex-col gap-5">
        <Link href={tendersHref("MINE")} className="w-fit text-sm text-muted-foreground underline-offset-4 hover:underline">
          ← Мои заявки
        </Link>
        <h2 className="text-2xl font-semibold">Новая заявка</h2>
        {account && !account.emailVerified ? (
          <div className="flex max-w-xl flex-col items-start gap-3">
            <FormAlert tone="info" message="Чтобы разместить заявку, сначала подтвердите адрес почты: код и ссылка в письме, которое мы отправили при регистрации." />
            <Button asChild variant="outline">
              <Link href={withReturnTo("/verify-email", `${TENDERS_PATH}/new`)}>Подтвердить почту</Link>
            </Button>
          </div>
        ) : null}
        {account?.emailVerified ? <NewTenderForm /> : null}
      </section>
    </TendersGate>
  )
}
