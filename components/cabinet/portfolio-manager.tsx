"use client"

import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Trash2 } from "lucide-react"
import { useForm } from "react-hook-form"
import { FormAlert } from "@/components/auth/form-alert"
import { ReviewBadge } from "@/components/cabinet/badges"
import { CategoriesPending } from "@/components/cabinet/categories-pending"
import { CreatorGate } from "@/components/cabinet/creator-gate"
import { UploadButton } from "@/components/cabinet/upload-button"
import { EditWorkButton, WORK_FIELD_ERRORS, WorkFields } from "@/components/cabinet/work-form"
import { EggImage } from "@/components/egg-image"
import { Button } from "@/components/ui/button"
import { EarlyPart } from "@/components/early-part"
import { LoadFailure } from "@/components/load-failure"
import { useQuestion } from "@/components/question"
import { expectGone, expectOk, unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { ApiError, errorTextOf } from "@/lib/api/errors"
import { type MyPortfolioItem, wasPublished } from "@/lib/cabinet"
import { type PortfolioValues, portfolioFields, portfolioSchema } from "@/lib/cabinet-schemas"
import { refreshCabinet, useCategories, useMyPortfolio } from "@/lib/cabinet-hooks"
import { withKey } from "@/lib/creation-key"
import { applyFieldErrors } from "@/lib/form-errors"
import { imageFileProblem, uploadImage } from "@/lib/media"

/** How many works are added at once: a portfolio starts with three, and the API takes 60 images an hour from an account. */
export const WORKS_AT_ONCE = 10

/**
 * New works (ADR 0041): several images are chosen at once, one category (first the one of the showcase) goes to all of them, a title only
 * to a single one. They are sent one after another; a sent one leaves the list, so after a failure only the rest is sent again.
 */
function AddWorksForm({ categoryId, hidden }: { categoryId: string; hidden: boolean }) {
  const [files, setFiles] = useState<File[]>([])
  // The images uploaded already. The id of an image is also the key of its work: sent again after a lost answer, it is not added twice (ADR 0076).
  const [uploaded] = useState(() => new WeakMap<File, string>())
  const [failure, setFailure] = useState<string | null>(null)
  const [sent, setSent] = useState<number | null>(null)
  const empty = { title: "", categoryId, subcategoryId: "" }
  const form = useForm<PortfolioValues>({ resolver: zodResolver(portfolioSchema), defaultValues: empty })
  const {
    handleSubmit,
    reset,
    setError,
    formState: { isSubmitting },
  } = form

  const choose = (chosen: File[]) => {
    const problems = chosen.flatMap((file) => {
      const problem = imageFileProblem(file)
      return problem ? [`${file.name}: ${problem}`] : []
    })
    const good = chosen.filter((file) => imageFileProblem(file) === null)
    if (good.length > WORKS_AT_ONCE) problems.push(`За один раз можно добавить до ${WORKS_AT_ONCE} работ, выбраны первые ${WORKS_AT_ONCE}.`)
    setFailure(problems.length > 0 ? problems.join(" ") : null)
    setFiles(good.slice(0, WORKS_AT_ONCE))
  }

  const add = handleSubmit(async (values) => {
    if (files.length === 0) return setFailure("Выберите изображения.")
    setFailure(null)
    const fields = portfolioFields(files.length === 1 ? values : { ...values, title: "" })
    let left = files
    setSent(0)
    try {
      for (const file of files) {
        const mediaId = uploaded.get(file) ?? (await uploadImage(file)).id
        uploaded.set(file, mediaId)
        await unwrap(api.POST("/v1/me/portfolio-items", { params: { header: withKey(mediaId) }, body: { mediaId, ...fields } }))
        left = left.slice(1)
        setFiles(left)
        setSent((count) => (count ?? 0) + 1)
      }
      // The next works are often of the same kind: the category stays.
      reset({ ...empty, categoryId: values.categoryId, subcategoryId: values.subcategoryId })
    } catch (error) {
      const shown = error instanceof ApiError && applyFieldErrors(error, setError, WORK_FIELD_ERRORS)
      if (!shown) setFailure(left.length < files.length ? `${errorTextOf(error)} Не добавлено: ${left.length}, их можно отправить снова.` : errorTextOf(error))
    } finally {
      setSent(null)
      await refreshCabinet()
    }
  })

  return (
    <form onSubmit={add} noValidate className="flex max-w-xl flex-col gap-4 rounded-xl border border-border p-4">
      <h3 className="font-semibold">Добавить работы</h3>
      {failure ? <FormAlert message={failure} /> : null}
      <div className="flex flex-col gap-2">
        <div>
          <UploadButton label={files.length > 0 ? "Выбрать другие изображения" : "Выбрать изображения"} disabled={isSubmitting} onFiles={choose} />
        </div>
        <p className="text-sm text-muted-foreground">До {WORKS_AT_ONCE} изображений за раз: JPEG, PNG или WebP. Большие фото уменьшим сами.</p>
        {files.length > 0 ? (
          <ul aria-label="Выбранные изображения" className="flex flex-col gap-1 text-sm">
            {files.map((file, index) => (
              <li key={`${file.name}-${index}`} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate">{file.name}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isSubmitting}
                  aria-label={`Убрать ${file.name}`}
                  onClick={() => setFiles((current) => current.filter((_, at) => at !== index))}
                >
                  Убрать
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <WorkFields form={form} withTitle={files.length <= 1} />
      {hidden ? (
        <p className="text-sm text-muted-foreground">Категорию вашей витрины больше нельзя выбрать для новых работ, поэтому выберите другую. Витрина остаётся в прежней.</p>
      ) : null}
      {files.length > 1 ? <p className="text-sm text-muted-foreground">Категория будет у всех; название каждой работы можно задать потом.</p> : null}
      <Button type="submit" className="w-fit" disabled={isSubmitting || files.length === 0}>
        {sent !== null ? `Загружаем ${Math.min(sent + 1, sent + files.length)} из ${sent + files.length}…` : "Добавить"}
      </Button>
    </form>
  )
}

/** The category of the showcase is chosen at once, so the form waits for the list of categories: it may be hidden by now (ADR 0044). */
function AddWorks({ categoryId = "" }: { categoryId?: string }) {
  const categories = useCategories()
  if (categories.length === 0) return <CategoriesPending />
  const offered = categories.some((category) => category.id === categoryId)
  return <AddWorksForm categoryId={offered ? categoryId : ""} hidden={categoryId !== "" && !offered} />
}

interface WorkTileProps {
  item: MyPortfolioItem
  index: number
  count: number
  /** A change is on its way: the next one is computed from the answer to this one, so the buttons wait. */
  busy: boolean
  onMove(from: number, to: number): void
  onRemove(): void
  onGone(): void
}

function WorkTile({ item, index, count, busy, onMove, onRemove, onGone }: WorkTileProps) {
  return (
    <li className="flex flex-col gap-2 rounded-xl border border-border p-2 min-[360px]:p-3">
      <EggImage image={item.image} alt={item.title ?? ""} sizes="(min-width: 768px) 25vw, 50vw" className="aspect-square w-full rounded-lg object-cover" />
      <div className="flex min-w-0 flex-col items-start gap-2">
        <ReviewBadge status={item.reviewStatus} />
        <span className="max-w-full truncate text-sm">{item.title ?? item.category.name}</span>
      </div>
      {item.rejectionReason ? <p className="text-sm text-destructive">{item.rejectionReason}</p> : null}
      {/* Two rows at the bottom of the tile, so that the buttons of a row stand at one height however long the titles are (ADR 0078). */}
      <div className="mt-auto flex flex-col gap-1">
        <div className="flex gap-1">
          <Button type="button" variant="outline" size="sm" className="flex-1" disabled={busy || index === 0} aria-label="Поднять выше" onClick={() => onMove(index, index - 1)}>
            ←
          </Button>
          <Button type="button" variant="outline" size="sm" className="flex-1" disabled={busy || index === count - 1} aria-label="Опустить ниже" onClick={() => onMove(index, index + 1)}>
            →
          </Button>
        </div>
        <div className="flex gap-1">
          <EditWorkButton item={item} onGone={onGone} disabled={busy} className="min-w-0 flex-1 max-sm:px-2" />
          <Button type="button" variant="ghost" size="sm" aria-label="Удалить" title="Удалить" disabled={busy} onClick={onRemove}>
            <Trash2 aria-hidden className="size-4" />
          </Button>
        </div>
      </div>
    </li>
  )
}

function PortfolioBody({ categoryId, published }: { categoryId?: string; published: boolean }) {
  const { data, error, isLoading, mutate } = useMyPortfolio()
  const [failure, setFailure] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [ask, question] = useQuestion()
  const items = [...(data?.items ?? [])].sort((a, b) => a.position - b.position)

  const run = async (action: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    setFailure(null)
    try {
      await action()
    } catch (problem) {
      setFailure(errorTextOf(problem))
    }
    await refreshCabinet()
    setBusy(false)
  }

  const move = (from: number, to: number) => {
    const order = items.map((item) => item.id)
    order.splice(to, 0, ...order.splice(from, 1))
    void run(() => expectOk(api.PUT("/v1/me/portfolio-items/order", { body: { itemIds: order } })))
  }

  const remove = async (item: MyPortfolioItem) => {
    if (!(await ask({ title: "Удалить эту работу?", text: "Она пропадёт из портфолио, вернуть её будет нельзя.", yes: "Удалить", danger: true }))) return
    void run(() => expectGone(api.DELETE("/v1/me/portfolio-items/{id}", { params: { path: { id: item.id } } })))
  }

  const gone = () => {
    setFailure("Этой работы больше нет: её удалили в другом окне или на другом устройстве.")
    void refreshCabinet()
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-2xl font-semibold">Портфолио</h2>
      <p className="text-sm text-muted-foreground">
        {published ? "" : "Для отправки витрины на проверку нужно не менее трёх работ. "}Новые работы видны посетителям после проверки.
      </p>
      {error ? <LoadFailure message={errorTextOf(error)} onRetry={() => mutate()} /> : null}
      {failure ? <FormAlert message={failure} /> : null}
      {question}
      {isLoading ? <p className="text-sm text-muted-foreground">Загружаем…</p> : null}
      {data && items.length === 0 ? <p className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground">Работ пока нет.</p> : null}
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {items.map((item, index) => (
          <WorkTile key={item.id} item={item} index={index} count={items.length} busy={busy} onMove={move} onRemove={() => void remove(item)} onGone={gone} />
        ))}
      </ul>
      <EarlyPart>
        <AddWorks categoryId={categoryId} />
      </EarlyPart>
    </section>
  )
}

export function PortfolioManager() {
  return <CreatorGate>{(profile) => <PortfolioBody categoryId={profile.category?.id} published={wasPublished(profile)} />}</CreatorGate>
}
