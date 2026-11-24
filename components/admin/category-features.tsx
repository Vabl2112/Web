"use client"

import { type FormEvent, useState } from "react"
import { ArrowDown, ArrowUp, Archive, ArchiveRestore, Pencil, Plus } from "lucide-react"
import { mutate } from "swr"
import { NoAccess } from "@/components/admin/no-access"
import { FormAlert } from "@/components/auth/form-alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { fieldTextOf } from "@/lib/api/errors"
import { useGet } from "@/lib/api/hooks"
import { ADMIN_PREFIX } from "@/lib/admin-hooks"
import type { components } from "@/lib/api/schema"
import { LISTING_TYPES, type ListingType } from "@/lib/catalog"
import { cn } from "@/lib/utils"

type AdminFeature = components["schemas"]["AdminFeature"]
type AdminFeatureOption = components["schemas"]["AdminFeatureOption"]
type FeatureKind = components["schemas"]["FeatureKind"]

const KEY = `${ADMIN_PREFIX}category-features`
const QUIET = { shouldRetryOnError: false, revalidateOnFocus: false } as const

const KIND_LABELS: Record<FeatureKind, string> = { ONE: "один вариант", MANY: "несколько вариантов" }
const TYPE_LABELS: Record<ListingType, string> = { SERVICE: "Услуги", READY_PRODUCT: "Готовые товары", MADE_TO_ORDER: "На заказ" }

/** Runs a change of the list and reads it again; the failure is given back as words for the person. */
function useChange() {
  const [failure, setFailure] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const run = async (change: () => Promise<unknown>) => {
    setBusy(true)
    setFailure(null)
    try {
      await change()
      await mutate(KEY)
      return true
    } catch (error) {
      setFailure(fieldTextOf(error))
      return false
    } finally {
      setBusy(false)
    }
  }
  return { failure, busy, run }
}

const featureBody = (feature: AdminFeature, change: Partial<Pick<AdminFeature, "name" | "position" | "archived">>) => ({
  name: change.name ?? feature.name,
  listingTypes: feature.listingTypes,
  position: change.position ?? feature.position,
  archived: change.archived ?? feature.archived,
})

const optionBody = (option: AdminFeatureOption, change: Partial<Pick<AdminFeatureOption, "name" | "position" | "archived">>) => ({
  name: change.name ?? option.name,
  position: change.position ?? option.position,
  archived: change.archived ?? option.archived,
})

const putFeature = (feature: AdminFeature, change: Parameters<typeof featureBody>[1]) =>
  unwrap(api.PUT("/v1/admin/category-features/{id}", { params: { path: { id: feature.id } }, body: featureBody(feature, change) }))

const putOption = (option: AdminFeatureOption, change: Parameters<typeof optionBody>[1]) =>
  unwrap(api.PUT("/v1/admin/feature-options/{id}", { params: { path: { id: option.id } }, body: optionBody(option, change) }))

/** A new name asked in the dialog of the browser; nothing when the person cancels or leaves it as it was. */
function askName(current: string): string | null {
  const name = window.prompt("Новое название", current)?.trim()
  return name && name !== current ? name : null
}

function SmallButton({ label, onClick, disabled, children }: { label: string; onClick(): void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <Button type="button" variant="ghost" size="icon" className="size-7" aria-label={label} title={label} onClick={onClick} disabled={disabled}>
      {children}
    </Button>
  )
}

function AddOption({ feature }: { feature: AdminFeature }) {
  const [name, setName] = useState("")
  const { failure, busy, run } = useChange()
  const add = async (event: FormEvent) => {
    event.preventDefault()
    if (name.trim() === "") return
    const done = await run(() =>
      unwrap(api.POST("/v1/admin/category-features/{id}/options", { params: { path: { id: feature.id } }, body: { name: name.trim() } })),
    )
    if (done) setName("")
  }
  return (
    <form onSubmit={add} className="flex flex-col gap-1">
      <div className="flex gap-2">
        <Input value={name} onChange={(event) => setName(event.target.value)} maxLength={60} placeholder="Новый вариант" aria-label={`Новый вариант: ${feature.name}`} className="h-8" />
        <Button type="submit" size="sm" variant="outline" disabled={busy}>
          <Plus aria-hidden className="size-4" />
          Добавить
        </Button>
      </div>
      {failure ? <p className="text-sm text-destructive">{failure}</p> : null}
    </form>
  )
}

function FeatureCard({ feature, neighbours }: { feature: AdminFeature; neighbours: { up?: AdminFeature; down?: AdminFeature } }) {
  const { failure, busy, run } = useChange()
  const swapFeature = (other: AdminFeature) => run(async () => {
    await putFeature(feature, { position: other.position })
    await putFeature(other, { position: feature.position })
  })
  const swapOption = (option: AdminFeatureOption, other: AdminFeatureOption) => run(async () => {
    await putOption(option, { position: other.position })
    await putOption(other, { position: option.position })
  })
  const options = [...feature.options].sort((a, b) => a.position - b.position)
  return (
    <li className={cn("flex flex-col gap-3 rounded-xl border border-border p-4", feature.archived && "bg-muted/40")}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className={cn("font-semibold", feature.archived && "text-muted-foreground line-through")}>{feature.name}</h3>
        <Badge variant="secondary">{KIND_LABELS[feature.kind]}</Badge>
        <span className="text-xs text-muted-foreground">
          {feature.listingTypes.length === 0 ? "для всех типов" : feature.listingTypes.map((type) => TYPE_LABELS[type]).join(", ")}
        </span>
        {feature.archived ? <Badge variant="outline">в архиве</Badge> : null}
        <div className="ml-auto flex items-center">
          <SmallButton label="Выше" disabled={busy || !neighbours.up} onClick={() => neighbours.up && void swapFeature(neighbours.up)}>
            <ArrowUp aria-hidden className="size-4" />
          </SmallButton>
          <SmallButton label="Ниже" disabled={busy || !neighbours.down} onClick={() => neighbours.down && void swapFeature(neighbours.down)}>
            <ArrowDown aria-hidden className="size-4" />
          </SmallButton>
          <SmallButton
            label="Переименовать"
            disabled={busy}
            onClick={() => {
              const name = askName(feature.name)
              if (name) void run(() => putFeature(feature, { name }))
            }}
          >
            <Pencil aria-hidden className="size-4" />
          </SmallButton>
          <SmallButton
            label={feature.archived ? "Вернуть из архива" : "В архив"}
            disabled={busy}
            onClick={() => void run(() => putFeature(feature, { archived: !feature.archived }))}
          >
            {feature.archived ? <ArchiveRestore aria-hidden className="size-4" /> : <Archive aria-hidden className="size-4" />}
          </SmallButton>
        </div>
      </div>
      {failure ? <FormAlert message={failure} /> : null}
      <ul aria-label={`Варианты: ${feature.name}`} className="flex flex-col divide-y divide-border rounded-lg border border-border">
        {options.map((option, index) => (
          <li key={option.id} className="flex items-center gap-2 px-3 py-1.5 text-sm">
            <span className={cn(option.archived && "text-muted-foreground line-through")}>{option.name}</span>
            {option.archived ? <Badge variant="outline">в архиве</Badge> : null}
            <div className="ml-auto flex items-center">
              <SmallButton label="Выше" disabled={busy || index === 0} onClick={() => void swapOption(option, options[index - 1])}>
                <ArrowUp aria-hidden className="size-4" />
              </SmallButton>
              <SmallButton label="Ниже" disabled={busy || index === options.length - 1} onClick={() => void swapOption(option, options[index + 1])}>
                <ArrowDown aria-hidden className="size-4" />
              </SmallButton>
              <SmallButton
                label="Переименовать"
                disabled={busy}
                onClick={() => {
                  const name = askName(option.name)
                  if (name) void run(() => putOption(option, { name }))
                }}
              >
                <Pencil aria-hidden className="size-4" />
              </SmallButton>
              <SmallButton
                label={option.archived ? "Вернуть из архива" : "В архив"}
                disabled={busy}
                onClick={() => void run(() => putOption(option, { archived: !option.archived }))}
              >
                {option.archived ? <ArchiveRestore aria-hidden className="size-4" /> : <Archive aria-hidden className="size-4" />}
              </SmallButton>
            </div>
          </li>
        ))}
        {options.length === 0 ? <li className="px-3 py-2 text-sm text-muted-foreground">Вариантов пока нет.</li> : null}
      </ul>
      <AddOption feature={feature} />
    </li>
  )
}

function AddFeature({ categoryId, categoryName }: { categoryId: string; categoryName: string }) {
  const [name, setName] = useState("")
  const [kind, setKind] = useState<FeatureKind>("MANY")
  const [types, setTypes] = useState<ListingType[]>([])
  const { failure, busy, run } = useChange()
  const add = async (event: FormEvent) => {
    event.preventDefault()
    if (name.trim() === "") return
    const done = await run(() =>
      unwrap(
        api.POST("/v1/admin/categories/{id}/features", { params: { path: { id: categoryId } }, body: { name: name.trim(), kind, listingTypes: types } }),
      ),
    )
    if (done) {
      setName("")
      setTypes([])
    }
  }
  return (
    <form onSubmit={add} aria-label={`Новая характеристика: ${categoryName}`} className="flex flex-col gap-3 rounded-xl border border-dashed border-border p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Input value={name} onChange={(event) => setName(event.target.value)} maxLength={60} placeholder="Новая характеристика" aria-label="Название характеристики" className="h-9 max-w-64" />
        <select
          value={kind}
          onChange={(event) => setKind(event.target.value as FeatureKind)}
          aria-label="Вид"
          className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
        >
          <option value="MANY">Несколько вариантов</option>
          <option value="ONE">Один вариант</option>
        </select>
        <Button type="submit" size="sm" disabled={busy}>
          <Plus aria-hidden className="size-4" />
          Добавить
        </Button>
      </div>
      <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <legend className="mb-1 text-muted-foreground">Для каких позиций (ни одной галочки — для всех):</legend>
        {LISTING_TYPES.map((type) => (
          <label key={type} className="flex items-center gap-2">
            <input
              type="checkbox"
              className="size-4 accent-foreground"
              checked={types.includes(type)}
              onChange={() => setTypes(types.includes(type) ? types.filter((other) => other !== type) : [...types, type])}
            />
            {TYPE_LABELS[type]}
          </label>
        ))}
      </fieldset>
      {failure ? <p className="text-sm text-destructive">{failure}</p> : null}
    </form>
  )
}

/**
 * The list of features the administrator keeps (ADR 0023): per top category its features and their options, archived ones too (struck
 * out). Nothing is deleted: an archived feature or option is no longer offered, but stays on the listings that have it.
 */
export function CategoryFeaturesAdmin() {
  const { data, error } = useGet(KEY, () => api.GET("/v1/admin/category-features"), QUIET)
  if (error?.status === 403) return <NoAccess />
  if (error) return <FormAlert message={fieldTextOf(error)} />
  if (!data) return <p className="text-sm text-muted-foreground">Загружаем…</p>
  return (
    <div className="flex flex-col gap-4">
      {data.items.map((category) => {
        const features = [...category.features].sort((a, b) => a.position - b.position)
        const active = features.filter((feature) => !feature.archived).length
        return (
          <details key={category.id} className="group rounded-2xl border border-border bg-card">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 p-4 [&::-webkit-details-marker]:hidden">
              <span className="text-lg font-semibold">{category.name}</span>
              <span className="text-sm text-muted-foreground">{active === 0 ? "без характеристик" : `характеристик: ${active}`}</span>
            </summary>
            <div className="flex flex-col gap-3 border-t border-border p-4">
              <ul className="flex flex-col gap-3">
                {features.map((feature, index) => (
                  <FeatureCard key={feature.id} feature={feature} neighbours={{ up: features[index - 1], down: features[index + 1] }} />
                ))}
              </ul>
              <AddFeature categoryId={category.id} categoryName={category.name} />
            </div>
          </details>
        )
      })}
    </div>
  )
}
