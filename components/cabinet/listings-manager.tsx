"use client"

import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { ChevronDown, ImageOff, X } from "lucide-react"
import { FormAlert } from "@/components/auth/form-alert"
import { TextField } from "@/components/auth/text-field"
import { ReviewBadge } from "@/components/cabinet/badges"
import { CategoriesPending } from "@/components/cabinet/categories-pending"
import { CreatorGate } from "@/components/cabinet/creator-gate"
import { CityField } from "@/components/cabinet/city-field"
import { FeatureFields, featuresOfType, offeredOptions } from "@/components/cabinet/feature-fields"
import { CheckboxField, SelectField, TextAreaField } from "@/components/cabinet/fields"
import { UploadButton } from "@/components/cabinet/upload-button"
import { DraftNotice } from "@/components/draft-notice"
import { EggImage } from "@/components/egg-image"
import { LoadFailure } from "@/components/load-failure"
import { ChosenPhotos, type PhotoPicker, usePhotoPicker } from "@/components/photo-picker"
import { useQuestion } from "@/components/question"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { useKeeping, useKeptDraft } from "@/hooks/use-draft"
import { expectGone, unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { ApiError, errorTextOf, fieldTextOf } from "@/lib/api/errors"
import { MAX_LISTING_PHOTOS, type MyCreatorProfile, type MyListing, listingPhotosText, listingPlaceHint, withOwnCategory } from "@/lib/cabinet"
import { EMPTY_LISTING_FIELDS, type ListingFields, type ListingValues, listingFieldsOf, listingRequest, listingSchema } from "@/lib/cabinet-schemas"
import { refreshCabinet, useCategories, useMyListings } from "@/lib/cabinet-hooks"
import { type City, LISTING_TYPES, LISTING_TYPE_LABELS } from "@/lib/catalog"
import { useCreationKey, withKey } from "@/lib/creation-key"
import { formatListingPrice, quoted } from "@/lib/format"
import { applyFieldErrors } from "@/lib/form-errors"
import { ownChangesOver } from "@/lib/own-changes"
import { useUnsavedWarning } from "@/lib/unsaved"

const FIELD_NAMES = {
  title: "title",
  description: "description",
  categoryId: "categoryId",
  subcategoryId: "subcategoryId",
  priceFromMinor: "price",
  durationText: "durationText",
  leadTimeDays: "leadTimeDays",
} as const

interface PhotosFieldProps {
  /** The photos the listing has and keeps. */
  stored: MyListing["photos"]
  picker: PhotoPicker
  onRemove(photoId: string): void
}

/** The photos of the listing in its form: those it has and the new ones. All of it is stored by the button of the form, as its text is. */
function PhotosField({ stored, picker, onRemove }: PhotosFieldProps) {
  return (
    <div role="group" aria-label="Фото" className="flex flex-col gap-2">
      <span className="text-sm leading-none font-medium">Фото</span>
      {stored.length > 0 ? (
        <ul aria-label="Фото позиции" className="flex flex-wrap gap-2">
          {stored.map((photo, at) => (
            <li key={photo.id} className="relative">
              <EggImage image={photo.image} alt={`Фото ${at + 1} позиции`} sizes="96px" className="size-24 rounded-lg border border-border object-cover" />
              {photo.reviewStatus === "APPROVED" ? null : (
                <span className="absolute inset-x-1 bottom-1 flex justify-center">
                  <ReviewBadge status={photo.reviewStatus} />
                </span>
              )}
              <Button
                type="button"
                variant="secondary"
                size="icon"
                className="absolute top-1 right-1 size-7 rounded-full"
                aria-label={`Удалить фото ${at + 1} позиции`}
                onClick={() => onRemove(photo.id)}
              >
                <X aria-hidden className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <ChosenPhotos picker={picker} />
      <div>
        <UploadButton label="Добавить фото" busy={picker.busy} disabled={picker.full} onFiles={(files) => void picker.add(files)} />
      </div>
      <p className="text-sm text-muted-foreground">До {MAX_LISTING_PHOTOS} фото, можно выбрать несколько сразу. Первое станет обложкой.</p>
      {picker.failure ? <FormAlert message={picker.failure} /> : null}
    </div>
  )
}

interface ListingFormProps {
  /** The showcase: a listing without a city of its own is where the showcase is. */
  showcase: MyCreatorProfile
  /** The listing as it is stored now; `null` for a new one. */
  listing: MyListing | null
  /** The new listing is there, but not everything of the form is stored yet: from now on the form changes this one. */
  onCreated(id: string): void
  onSaved(): void
  /** The listing was deleted in another window meanwhile: there is nothing to save. */
  onGone(listing: MyListing): void
}

/**
 * The form of one listing with its photos, to create or to change. The type is chosen once: the API does not let it change afterwards. The
 * photos go after the text, one by one; what has gone leaves the form, so after a failure only the rest is sent again.
 */
function ListingForm({ showcase, listing, onCreated, onSaved, onGone }: ListingFormProps) {
  const categories = withOwnCategory(useCategories(), listing ?? undefined)
  const [failure, setFailure] = useState<string | null>(null)
  // The options of the features (ADR 0023) and the city live beside the form; only the options of the chosen category and type are sent.
  const [stored, setStored] = useState(() => (listing ? listingFieldsOf(listing) : EMPTY_LISTING_FIELDS))
  const draft = useKeptDraft(`listing:${listing?.id ?? "new"}`, stored)
  const [city, setCity] = useState<City | null>(draft.initial.city)
  const [optionIds, setOptionIds] = useState<string[]>(draft.initial.optionIds)
  const [removed, setRemoved] = useState<string[]>([])
  const photos = (listing?.photos ?? []).filter((photo) => !removed.includes(photo.id))
  const picker = usePhotoPicker(MAX_LISTING_PHOTOS - photos.length)
  const {
    register,
    handleSubmit,
    control,
    reset,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ListingValues>({ resolver: zodResolver(listingSchema), defaultValues: draft.initial })
  const typed = useWatch({ control }) as ListingValues
  const current = useMemo<ListingFields>(() => ({ ...typed, city, optionIds }), [typed, city, optionIds])
  useKeeping(draft.key, current, stored)
  // The chosen photos are not in the draft: leaving the page with them asks first.
  useUnsavedWarning(picker.photos.length > 0 && !isSubmitting)

  const startAnew = () => {
    draft.drop()
    reset(stored)
    setCity(stored.city)
    setOptionIds(stored.optionIds)
  }
  const type = useWatch({ control, name: "type" })
  const chosenCategory = useWatch({ control, name: "categoryId" })
  const category = categories.find((candidate) => candidate.id === chosenCategory)
  const subcategories = category?.children ?? []
  const features = featuresOfType(category?.features ?? [], type)

  /** The body of a save: of the options only those that the chosen category and the type have. */
  const bodyOf = (fields: ListingFields, attributes?: Record<string, string>) => {
    const own = categories.find((candidate) => candidate.id === fields.categoryId)
    const offered = offeredOptions(featuresOfType(own?.features ?? [], fields.type))
    return listingRequest(fields, attributes, fields.city?.id, fields.optionIds.filter((id) => offered.has(id)))
  }

  /** Saves what the person has changed here over the listing as it is now: another window or the phone may have changed the rest. */
  const change = async (id: string, fields: ListingFields) => {
    const path = { params: { path: { id } } }
    const now = await unwrap(api.GET("/v1/me/listings/{id}", path))
    await unwrap(api.PUT("/v1/me/listings/{id}", { ...path, body: bodyOf(ownChangesOver(stored, fields, listingFieldsOf(now)), now.attributes) }))
  }

  /** Takes away what is removed first: a listing has room for ten. */
  const storePhotos = async (id: string) => {
    for (const photoId of removed) {
      if (!listing?.photos.some((photo) => photo.id === photoId)) continue
      await expectGone(api.DELETE("/v1/me/listings/{id}/photos/{photoId}", { params: { path: { id, photoId } } }))
    }
    for (const photo of picker.photos) {
      await unwrap(api.POST("/v1/me/listings/{id}/photos", { params: { path: { id }, header: withKey(photo.id) }, body: { mediaId: photo.id } }))
      picker.remove(photo.id)
    }
  }

  const creation = useCreationKey("listing:new")
  const save = handleSubmit(async (values) => {
    setFailure(null)
    const fields = { ...values, city, optionIds }
    try {
      let id = listing?.id
      if (listing) {
        await change(listing.id, fields)
      } else {
        const body = { ...bodyOf(fields), type: values.type }
        const created = await unwrap(api.POST("/v1/me/listings", { params: { header: creation.header(body) }, body }))
        creation.done()
        id = created.id
      }
      // The form may stay for the photos: what is changed in it from now on is changed against what it has just saved.
      setStored(fields)
      draft.drop()
      try {
        await storePhotos(id!)
      } catch (error) {
        // The text is stored. The form stays with the photos that are left, and the button sends only them and the text again.
        await refreshCabinet()
        if (!listing) onCreated(id!)
        setFailure(`Позиция сохранена, но не все фото добавлены. ${errorTextOf(error)}`)
        return
      }
      await refreshCabinet()
      onSaved()
    } catch (error) {
      if (listing && error instanceof ApiError && error.status === 404) {
        draft.drop()
        return onGone(listing)
      }
      const shown = error instanceof ApiError && applyFieldErrors(error, setError, FIELD_NAMES)
      setFailure(shown ? null : fieldTextOf(error))
    }
  })

  // The select of the category takes its value when it appears; with no categories yet it would show the placeholder for a listing that has one.
  if (categories.length === 0) return <CategoriesPending />

  return (
    <form onSubmit={save} noValidate className="flex flex-col gap-4">
      {failure ? <FormAlert message={failure} /> : null}
      <DraftNotice shown={draft.restored} onDrop={startAnew} />
      <SelectField
        label="Тип"
        disabled={listing !== null}
        hint={listing ? "Тип нельзя изменить после создания." : undefined}
        options={LISTING_TYPES.map((value) => ({ value, label: LISTING_TYPE_LABELS[value] }))}
        {...register("type")}
      />
      <TextField label="Название" error={errors.title?.message} {...register("title")} />
      <PhotosField stored={photos} picker={picker} onRemove={(photoId) => setRemoved((ids) => [...ids, photoId])} />
      <SelectField
        label="Категория"
        placeholder="Выберите категорию"
        options={categories.map((category) => ({ value: category.id, label: category.name }))}
        error={errors.categoryId?.message}
        // A subcategory belongs to one category: another category leaves the old choice behind, and the API refuses the pair.
        {...register("categoryId", { onChange: () => setValue("subcategoryId", "") })}
      />
      {subcategories.length > 0 ? (
        <SelectField
          label="Подкатегория"
          placeholder="Не выбрана"
          hint="По ней покупатели находят позицию в каталоге."
          options={subcategories.map((child) => ({ value: child.id, label: child.name }))}
          error={errors.subcategoryId?.message}
          {...register("subcategoryId")}
        />
      ) : null}
      <FeatureFields features={features} chosen={optionIds} onChange={setOptionIds} />
      <TextAreaField label="Описание" rows={5} error={errors.description?.message} {...register("description")} />
      <TextField
        label={type === "READY_PRODUCT" ? "Цена, ₽" : "Цена от, ₽"}
        inputMode="decimal"
        hint={type === "READY_PRODUCT" ? "Покупатель увидит её без «от». Пусто — «по договорённости»." : "Пусто — «по договорённости»."}
        error={errors.price?.message}
        {...register("price")}
      />
      {type === "SERVICE" ? <TextField label="Длительность" hint="Например, «2 часа»." error={errors.durationText?.message} {...register("durationText")} /> : null}
      {type === "READY_PRODUCT" ? <CheckboxField label="В наличии" {...register("inStock")} /> : null}
      {type === "MADE_TO_ORDER" ? (
        <TextField label="Срок изготовления, дней" inputMode="numeric" error={errors.leadTimeDays?.message} {...register("leadTimeDays")} />
      ) : null}
      <CityField value={city} onChange={setCity} hint={listingPlaceHint(showcase)} />
      <CheckboxField label="Возможна доставка" {...register("deliveryAvailable")} />
      <CheckboxField label="Скрыть из каталога" {...register("hidden")} />
      <Button type="submit" className="w-fit" disabled={isSubmitting || picker.busy}>
        {isSubmitting ? "Сохраняем…" : "Сохранить"}
      </Button>
    </form>
  )
}

/** One listing in a few lines (ADR 0061): seven of them used to take almost six screens of a phone. The photos are in the form. */
function ListingRow({ listing, onEdit, onGone }: { listing: MyListing; onEdit(): void; onGone(listing: MyListing): void }) {
  const [busy, setBusy] = useState(false)
  const [ask, question] = useQuestion()
  const [failure, setFailure] = useState<string | null>(null)

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true)
    setFailure(null)
    try {
      await action()
      await refreshCabinet()
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return onGone(listing)
      setFailure(errorTextOf(error))
    } finally {
      setBusy(false)
    }
  }

  // The API takes a listing as a whole. It is read again first: the list may be older than a change made in another tab, and would undo it.
  const setHidden = (hidden: boolean) =>
    run(async () => {
      const path = { params: { path: { id: listing.id } } }
      const stored = await unwrap(api.GET("/v1/me/listings/{id}", path))
      const fields = listingFieldsOf(stored)
      await unwrap(api.PUT("/v1/me/listings/{id}", { ...path, body: listingRequest({ ...fields, hidden }, stored.attributes, fields.city?.id, fields.optionIds) }))
    })

  const remove = async () => {
    const text = `Вернуть её будет нельзя.${listing.status === "HIDDEN" ? "" : " Чтобы убрать позицию на время, скройте её."}`
    if (!(await ask({ title: `Удалить позицию ${quoted(listing.title)}?`, text, yes: "Удалить", danger: true }))) return
    void run(() => expectGone(api.DELETE("/v1/me/listings/{id}", { params: { path: { id: listing.id } } })))
  }

  const cover = listing.photos[0]
  const hidden = listing.status === "HIDDEN"
  return (
    <li className="flex flex-col gap-2 rounded-xl border border-border p-3">
      {/* On the narrowest phones the buttons go under the words: beside them a word had no room and was broken (ADR 0079). */}
      <div className="flex gap-3 max-[359px]:flex-wrap">
        <button type="button" onClick={onEdit} aria-label={`Изменить ${quoted(listing.title)}`} tabIndex={-1} className="size-16 shrink-0 cursor-pointer sm:size-20">
          {cover ? (
            <EggImage image={cover.image} alt="" sizes="80px" className="size-full rounded-lg object-cover" />
          ) : (
            <span className="flex size-full items-center justify-center rounded-lg bg-muted text-muted-foreground">
              <ImageOff aria-hidden className="size-5" />
            </span>
          )}
        </button>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h3 className="line-clamp-2 font-semibold wrap-anywhere">{listing.title}</h3>
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{formatListingPrice(listing)}</span> · {LISTING_TYPE_LABELS[listing.type]} · {listingPhotosText(listing.photos)}
          </p>
          <div className="flex flex-wrap gap-1">
            <ReviewBadge status={listing.reviewStatus} />
            {hidden ? <Badge variant="secondary">Скрыта</Badge> : null}
          </div>
        </div>
        <div className="flex shrink-0 flex-col gap-1 max-[359px]:w-full max-[359px]:flex-row sm:flex-row sm:items-start">
          <Button type="button" variant="outline" size="sm" className="max-sm:h-10" onClick={onEdit}>
            Изменить
          </Button>
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="sm" className="max-sm:h-10" disabled={busy}>
                Ещё
                <ChevronDown aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem className="pointer-coarse:min-h-11" onSelect={() => void setHidden(!hidden)}>
                {hidden ? "Показать в каталоге" : "Скрыть из каталога"}
              </DropdownMenuItem>
              <DropdownMenuItem className="pointer-coarse:min-h-11" variant="destructive" onSelect={remove}>
                Удалить позицию
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      {listing.rejectionReason ? <FormAlert message={`Отклонено: ${listing.rejectionReason}`} /> : null}
      {failure ? <FormAlert message={failure} /> : null}
      {question}
    </li>
  )
}

function ListingsBody({ showcase }: { showcase: MyCreatorProfile }) {
  const { data, error, isLoading, mutate } = useMyListings()
  /** The id of the listing in the form, or "new"; the listing itself is taken from the list, as it is stored now. */
  const [editing, setEditing] = useState<string | null>(null)
  const edited = data?.items.find((listing) => listing.id === editing) ?? null
  const close = () => setEditing(null)
  const [gone, setGone] = useState<string | null>(null)
  const onGone = (listing: MyListing) => {
    setGone(`Позиции ${quoted(listing.title)} больше нет: её удалили в другом окне или на другом устройстве.`)
    close()
    void refreshCabinet()
  }
  const edit = (id: string) => {
    setGone(null)
    setEditing(id)
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-2xl font-semibold">Позиции</h2>
        <Button onClick={() => edit("new")}>Добавить позицию</Button>
      </div>
      <p className="text-sm text-muted-foreground">Новые позиции и фото видны посетителям после проверки.</p>
      {error ? <LoadFailure message={errorTextOf(error)} onRetry={() => mutate()} /> : null}
      {gone ? <FormAlert message={gone} /> : null}
      {isLoading ? <p className="text-sm text-muted-foreground">Загружаем…</p> : null}
      {data && data.items.length === 0 ? <p className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground">Позиций пока нет.</p> : null}
      <ul className="flex flex-col gap-3">
        {data?.items.map((listing) => (
          <ListingRow key={listing.id} listing={listing} onEdit={() => edit(listing.id)} onGone={onGone} />
        ))}
      </ul>
      <Dialog open={editing !== null} onOpenChange={(open) => !open && close()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing === "new" ? "Новая позиция" : "Изменить позицию"}</DialogTitle>
            <DialogDescription>Услуга, готовый товар или работа на заказ.</DialogDescription>
          </DialogHeader>
          {editing === "new" || edited ? (
            <ListingForm showcase={showcase} listing={edited} onCreated={setEditing} onSaved={close} onGone={onGone} />
          ) : (
            // The list was read again on the return to the tab, and the listing is not in it any more.
            <FormAlert message="Этой позиции больше нет: её удалили в другом окне или на другом устройстве." />
          )}
        </DialogContent>
      </Dialog>
    </section>
  )
}

export function ListingsManager() {
  return <CreatorGate>{(profile) => <ListingsBody showcase={profile} />}</CreatorGate>
}
