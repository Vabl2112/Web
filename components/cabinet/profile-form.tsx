"use client"

import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { FormAlert } from "@/components/auth/form-alert"
import { TextField } from "@/components/auth/text-field"
import { CategoriesPending } from "@/components/cabinet/categories-pending"
import { CreatorGate } from "@/components/cabinet/creator-gate"
import { SelectField, TextAreaField } from "@/components/cabinet/fields"
import { PlaceField } from "@/components/cabinet/place-field"
import { UploadButton } from "@/components/cabinet/upload-button"
import { EggImage } from "@/components/egg-image"
import { DraftNotice } from "@/components/draft-notice"
import { Button } from "@/components/ui/button"
import { WithCode } from "@/components/early-part"
import { useKeeping, useKeptDraft } from "@/hooks/use-draft"
import { expectOk, unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { ApiError, errorTextOf } from "@/lib/api/errors"
import { type MyCreatorProfile, type ShowcasePlace, placeProblem, withOwnCategory } from "@/lib/cabinet"
import { type ProfileFields, type ProfileValues, profileFieldsOf, profileRequest, profileSchema } from "@/lib/cabinet-schemas"
import { refreshCabinet, useCategories, useMyProfile } from "@/lib/cabinet-hooks"
import { applyFieldErrors } from "@/lib/form-errors"
import { imageFileProblem, uploadImage } from "@/lib/media"
import { ownChangesOver } from "@/lib/own-changes"

function Avatar({
  profile,
  onChange,
  onError,
  busy,
}: {
  profile: MyCreatorProfile
  onChange(file: File): void
  onError(error: unknown): void
  busy: boolean
}) {
  const remove = async () => {
    try {
      await expectOk(api.DELETE("/v1/me/creator-profile/avatar"))
      await refreshCabinet()
    } catch (error) {
      onError(error)
    }
  }
  return (
    <div className="flex items-center gap-4">
      {profile.avatar ? (
        <EggImage image={profile.avatar.image} alt="Аватар" sizes="96px" className="size-24 rounded-full object-cover" />
      ) : (
        <span aria-hidden className="flex size-24 items-center justify-center rounded-full bg-muted text-sm text-muted-foreground">
          Нет аватара
        </span>
      )}
      <div className="flex flex-col items-start gap-2">
        <UploadButton label={profile.avatar ? "Заменить аватар" : "Загрузить аватар"} busy={busy} onFile={onChange} />
        {profile.avatar || profile.pendingAvatar ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => void remove()}>
            {profile.pendingAvatar ? "Убрать новый аватар" : "Удалить аватар"}
          </Button>
        ) : null}
        {profile.pendingAvatar ? <p className="text-sm text-muted-foreground">Новый аватар ждёт проверки.</p> : null}
      </div>
    </div>
  )
}

function ProfileFormBody({ profile }: { profile: MyCreatorProfile }) {
  const categories = withOwnCategory(useCategories(), profile)
  const { change } = useMyProfile()
  const [note, setNote] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  // What is stored: a form that says the same has nothing to keep. A new avatar changes the profile, but not this text.
  const [stored, setStored] = useState(() => profileFieldsOf(profile))
  const draft = useKeptDraft("profile", stored)
  const [place, setPlace] = useState<ShowcasePlace>(draft.initial.place)
  const [placeError, setPlaceError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    control,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ProfileValues>({ resolver: zodResolver(profileSchema), defaultValues: draft.initial })
  const typed = useWatch({ control }) as ProfileValues
  const current = useMemo<ProfileFields>(() => ({ ...typed, place }), [typed, place])
  useKeeping(draft.key, current, stored)

  const show = (fields: ProfileFields) => {
    reset(fields)
    setPlace(fields.place)
    setPlaceError(null)
  }
  const startAnew = () => {
    draft.drop()
    show(stored)
  }
  /** The showcase as it is now: another window or the phone may have changed it since this page opened. */
  const readNow = async () => profileFieldsOf(await unwrap(api.GET("/v1/me/creator-profile")))

  const store = async (body: ReturnType<typeof profileRequest> & { avatarMediaId?: string }) => {
    const saved = await unwrap(api.PUT("/v1/me/creator-profile", { body }))
    await change(saved, { revalidate: false })
    await refreshCabinet()
  }

  const fail = (error: unknown) => {
    const shown = error instanceof ApiError && applyFieldErrors(error, setError, { displayName: "displayName", bio: "bio", categoryId: "categoryId", experienceSinceYear: "experienceSinceYear" })
    setFailure(shown ? null : errorTextOf(error))
  }

  const save = handleSubmit(async (values) => {
    setNote(null)
    setFailure(null)
    const problem = placeProblem(place)
    setPlaceError(problem)
    if (problem) return
    try {
      const fields = ownChangesOver(stored, { ...values, place }, await readNow())
      await store(profileRequest(fields, fields.place))
      draft.drop()
      setStored(fields)
      show(fields)
      setNote("Сохранено.")
    } catch (error) {
      fail(error)
    }
  })

  const changeAvatar = async (file: File) => {
    setNote(null)
    const problem = imageFileProblem(file)
    if (problem) return setFailure(problem)
    setFailure(null)
    setUploading(true)
    try {
      const media = await uploadImage(file)
      // The API takes the avatar only with the whole text. It goes with the text that is stored: what is typed in the form is not finished
      // until the person saves it, and it stays there.
      const now = await readNow()
      await store({ ...profileRequest(now, now.place), avatarMediaId: media.id })
      setNote("Новый аватар отправлен на проверку.")
    } catch (error) {
      fail(error)
    } finally {
      setUploading(false)
    }
  }

  if (categories.length === 0) return <CategoriesPending />

  return (
    <div className="flex max-w-xl flex-col gap-6">
      <h2 className="text-2xl font-semibold">Профиль</h2>
      <Avatar profile={profile} onChange={(file) => void changeAvatar(file)} onError={fail} busy={uploading} />
      <form onSubmit={save} noValidate className="flex flex-col gap-4">
        {failure ? <FormAlert message={failure} /> : null}
        {note ? <FormAlert tone="info" message={note} /> : null}
        <DraftNotice shown={draft.restored} onDrop={startAnew} />
        <TextField
          label="Название витрины"
          hint={
            profile.verified
              ? "Имя или название студии. С новым названием отметка «Проверен» пропадёт, вернуть её может администратор."
              : "Имя или название студии, как его увидят посетители."
          }
          error={errors.displayName?.message}
          {...register("displayName")}
        />
        <SelectField
          label="Категория"
          placeholder="Выберите категорию"
          options={categories.map((category) => ({ value: category.id, label: category.name }))}
          error={errors.categoryId?.message}
          {...register("categoryId")}
        />
        <TextAreaField label="О себе" rows={6} error={errors.bio?.message} {...register("bio")} />
        <TextField label="Теги" hint="Через запятую, не больше 10: например, «кружки, ручная работа»." error={errors.tags?.message} {...register("tags")} />
        <PlaceField
          value={place}
          onChange={(next) => {
            setPlace(next)
            setPlaceError(null)
          }}
          error={placeError ?? undefined}
        />
        <TextField
          label="Год начала работы"
          hint="Необязательно. По нему на витрине покажут опыт, например «Опыт 8 лет»."
          inputMode="numeric"
          error={errors.experienceSinceYear?.message}
          {...register("experienceSinceYear")}
        />
        <Button type="submit" className="w-fit" disabled={isSubmitting}>
          {isSubmitting ? "Сохраняем…" : "Сохранить"}
        </Button>
      </form>
    </div>
  )
}

/** The text of the showcase and its avatar. The visitors of a published showcase see a new text at once and the team looks at it later; a new avatar waits for its review. */
export function ProfileForm() {
  return <CreatorGate>
      {(profile) => (
        <WithCode>
          <ProfileFormBody profile={profile} />
        </WithCode>
      )}
    </CreatorGate>
}
