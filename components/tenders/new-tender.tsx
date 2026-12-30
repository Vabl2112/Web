"use client"

import { type FormEvent, useState } from "react"
import Link from "@/components/link"
import { useRouter } from "next/navigation"
import { ConfirmAddress } from "@/components/auth/confirm-address"
import { FormAlert } from "@/components/auth/form-alert"
import { TextField } from "@/components/auth/text-field"
import { CategoriesPending } from "@/components/cabinet/categories-pending"
import { CityField } from "@/components/cabinet/city-field"
import { SelectField, TextAreaField } from "@/components/cabinet/fields"
import { UploadButton } from "@/components/cabinet/upload-button"
import { ChosenPhotos, type PhotoPicker, usePhotoPicker } from "@/components/photo-picker"
import { TendersGate } from "@/components/tenders/tenders-gate"
import { DraftNotice } from "@/components/draft-notice"
import { Button } from "@/components/ui/button"
import { WithCode } from "@/components/early-part"
import { useDraft } from "@/hooks/use-draft"
import { agreedDayLimits } from "@/lib/agreed-day"
import { unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { useSession } from "@/lib/auth/session"
import { useCategories } from "@/lib/cabinet-hooks"
import type { City } from "@/lib/catalog"
import { useCreationKey } from "@/lib/creation-key"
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
} from "@/lib/tenders"
import { refreshTenders } from "@/lib/tenders-hooks"
import { useUnsavedWarning } from "@/lib/unsaved"

const EMPTY: TenderForm = { title: "", text: "", categoryId: "", budget: "", wantedBy: "" }
const BLANK = { form: EMPTY, city: null as City | null }

/** The examples of what is wanted. */
function Photos({ picker }: { picker: PhotoPicker }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm leading-none font-medium">Фото-примеры (необязательно)</span>
      <ChosenPhotos picker={picker} />
      <div>
        <UploadButton label="Добавить фото" busy={picker.busy} disabled={picker.full} onFiles={(files) => void picker.add(files)} />
      </div>
      <p className="text-sm text-muted-foreground">До {MAX_TENDER_PHOTOS} фото: что понравилось, эскиз, место для вещи.</p>
      {picker.failure ? <FormAlert message={picker.failure} /> : null}
    </div>
  )
}

function NewTenderForm() {
  const router = useRouter()
  const categories = useCategories()
  const [{ form, city }, setDraft, draft] = useDraft("tender", BLANK)
  const setForm = (next: (current: TenderForm) => TenderForm) => setDraft((current) => ({ ...current, form: next(current.form) }))
  const setCity = (next: City | null) => setDraft((current) => ({ ...current, city: next }))
  const picker = usePhotoPicker(MAX_TENDER_PHOTOS)
  const [errors, setErrors] = useState<FormErrors<TenderForm>>({})
  const [failure, setFailure] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [published, setPublished] = useState(false)
  // What is typed is kept as a draft; the photos are not, so leaving with them asks first.
  useUnsavedWarning(!published && picker.photos.length > 0)

  const change = (key: keyof TenderForm) => (event: { target: { value: string } }) => {
    setForm((current) => ({ ...current, [key]: event.target.value }))
    setErrors((current) => ({ ...current, [key]: undefined }))
  }

  const creation = useCreationKey("tender")
  const publish = async (event: FormEvent) => {
    event.preventDefault()
    const checked = checkTender(
      form,
      city?.id,
      picker.photos.map((photo) => photo.id),
    )
    if ("errors" in checked) {
      setErrors(checked.errors)
      return setFailure("Проверьте отмеченные поля.")
    }
    setErrors({})
    setFailure(null)
    setBusy(true)
    try {
      const tender = await unwrap(api.POST("/v1/tenders", { params: { header: creation.header(checked.input) }, body: checked.input }))
      creation.done()
      setPublished(true)
      draft.clear()
      await refreshTenders()
      router.push(`${TENDERS_PATH}/${tender.id}`)
    } catch (error) {
      setFailure(tenderErrorText(error, "publish"))
      setBusy(false)
    }
  }

  if (categories.length === 0) return <CategoriesPending />
  return (
    <form onSubmit={(event) => void publish(event)} noValidate className="flex max-w-xl flex-col gap-5">
      {failure ? <FormAlert message={failure} /> : null}
      <DraftNotice shown={draft.restored} onDrop={draft.clear} />
      <TextField label="Что вам нужно" hint="Одной строкой, например «Шесть тарелок на свадьбу»." maxLength={MAX_TENDER_TITLE} value={form.title} onChange={change("title")} error={errors.title} />
      <TextAreaField
        label="Подробности"
        hint="Размер, материал, количество, что важно. Телефон и адрес не пишите: заявку видят все мастера. Их можно сообщить выбранному мастеру в переписке."
        rows={6}
        limit={MAX_TENDER_TEXT}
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
        <TextField label="Желаемая дата (необязательно)" type="date" {...agreedDayLimits()} value={form.wantedBy} onChange={change("wantedBy")} error={errors.wantedBy} />
      </div>
      <Photos picker={picker} />
      <p className="rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">
        Заявку сразу увидят мастера с опубликованной витриной. Изменить её нельзя, но можно закрыть и разместить новую. Она открыта 30 дней.
      </p>
      <Button type="submit" className="w-fit" disabled={busy || picker.busy}>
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
        <Link href={tendersHref("MINE")} className="touch-area w-fit text-sm text-muted-foreground underline-offset-4 hover:underline">
          ← Мои заявки
        </Link>
        <h2 className="text-2xl font-semibold">Новая заявка</h2>
        {account && !account.emailVerified ? (
          <ConfirmAddress purpose="Чтобы разместить заявку" returnTo={`${TENDERS_PATH}/new`} />
        ) : null}
        {account?.emailVerified ? (
          <WithCode>
            <NewTenderForm />
          </WithCode>
        ) : null}
      </section>
    </TendersGate>
  )
}
