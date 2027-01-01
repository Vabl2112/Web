"use client"

import { type FormEvent, type ReactNode, useState } from "react"
import { ArrowDown, ArrowUp, Archive, ArchiveRestore, Pencil, Plus } from "lucide-react"
import { FormAlert } from "@/components/auth/form-alert"
import { LoadFailure } from "@/components/load-failure"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { fieldTextOf } from "@/lib/api/errors"
import { useGet } from "@/lib/api/hooks"
import { ADMIN_PREFIX, refreshAdmin } from "@/lib/admin-hooks"
import type { components } from "@/lib/api/schema"
import { LISTING_TYPES, type ListingType } from "@/lib/catalog"
import { cn } from "@/lib/utils"

type AdminFeature = components["schemas"]["AdminFeature"]
type AdminFeatureOption = components["schemas"]["AdminFeatureOption"]
type FeatureKind = components["schemas"]["FeatureKind"]
type MoveDirection = components["schemas"]["MoveDirection"]

const KEY = `${ADMIN_PREFIX}category-features`
// Every change sends the whole entry, so the list is read again on the return to the tab: another window may have changed it (ADR 0084).
const LIVE = { shouldRetryOnError: false, revalidateOnFocus: true } as const

const KIND_LABELS: Record<FeatureKind, string> = { ONE: "один вариант", MANY: "несколько вариантов" }
const TYPE_LABELS: Record<ListingType, string> = { SERVICE: "Услуги", READY_PRODUCT: "Готовые товары", MADE_TO_ORDER: "На заказ" }

/** Runs a change of the categories or their features and reads them again; the failure is given back as words for the person. */
export function useChange() {
  const [failure, setFailure] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const run = async (change: () => Promise<unknown>) => {
    setBusy(true)
    setFailure(null)
    try {
      await change()
      await refreshAdmin()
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

const featureBody = (feature: AdminFeature, change: Partial<Pick<AdminFeature, "name" | "archived">>) => ({
  name: change.name ?? feature.name,
  listingTypes: feature.listingTypes,
  position: feature.position,
  archived: change.archived ?? feature.archived,
})

const optionBody = (option: AdminFeatureOption, change: Partial<Pick<AdminFeatureOption, "name" | "archived">>) => ({
  name: change.name ?? option.name,
  position: option.position,
  archived: change.archived ?? option.archived,
})

const putFeature = (feature: AdminFeature, change: Parameters<typeof featureBody>[1]) =>
  unwrap(api.PUT("/v1/admin/category-features/{id}", { params: { path: { id: feature.id } }, body: featureBody(feature, change) }))

const putOption = (option: AdminFeatureOption, change: Parameters<typeof optionBody>[1]) =>
  unwrap(api.PUT("/v1/admin/feature-options/{id}", { params: { path: { id: option.id } }, body: optionBody(option, change) }))

const moveFeature = (id: string, direction: MoveDirection) =>
  unwrap(api.POST("/v1/admin/category-features/{id}/move", { params: { path: { id } }, body: { direction } }))

const moveOption = (id: string, direction: MoveDirection) =>
  unwrap(api.POST("/v1/admin/feature-options/{id}/move", { params: { path: { id } }, body: { direction } }))

/** A new name asked in the dialog of the browser; nothing when the person cancels or leaves it as it was. */
export function askName(current: string): string | null {
  const name = window.prompt("Новое название", current)?.trim()
  return name && name !== current ? name : null
}

interface SmallButtonProps {
  label: string
  /** The name of the row the button belongs to: a page has many buttons "Выше", and a screen reader tells them apart by it. */
  of: string
  onClick(): void
  disabled?: boolean
  children: ReactNode
}

export function SmallButton({ label, of, onClick, disabled, children }: SmallButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="size-7"
      aria-label={`${label}: ${of}`}
      title={label}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </Button>
  )
}

/** One place up or down among the neighbours; at an end of the list its arrow is off. */
export function MoveButtons({ of, first, last, busy, onMove }: { of: string; first: boolean; last: boolean; busy: boolean; onMove(direction: MoveDirection): void }) {
  return (
    <>
      <SmallButton label="Выше" of={of} disabled={busy || first} onClick={() => onMove("UP")}>
        <ArrowUp aria-hidden className="size-4" />
      </SmallButton>
      <SmallButton label="Ниже" of={of} disabled={busy || last} onClick={() => onMove("DOWN")}>
        <ArrowDown aria-hidden className="size-4" />
      </SmallButton>
    </>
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

function FeatureCard({ feature, first, last }: { feature: AdminFeature; first: boolean; last: boolean }) {
  const { failure, busy, run } = useChange()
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
          <MoveButtons of={feature.name} first={first} last={last} busy={busy} onMove={(direction) => void run(() => moveFeature(feature.id, direction))} />
          <SmallButton
            label="Переименовать"
            of={feature.name}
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
            of={feature.name}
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
          <li key={option.id} className="flex flex-wrap items-center gap-x-2 px-3 py-1.5 text-sm">
            <span className={cn("min-w-0 break-words", option.archived && "text-muted-foreground line-through")}>{option.name}</span>
            {option.archived ? <Badge variant="outline">в архиве</Badge> : null}
            <div className="ml-auto flex items-center">
              <MoveButtons
                of={option.name}
                first={index === 0}
                last={index === options.length - 1}
                busy={busy}
                onMove={(direction) => void run(() => moveOption(option.id, direction))}
              />
              <SmallButton
                label="Переименовать"
                of={option.name}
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
                of={option.name}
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
              className="size-4 shrink-0 accent-foreground"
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
 * The features of one category the administrator keeps (ADR 0023) and their options, archived ones too (struck out). Nothing is deleted:
 * an archived feature or option is no longer offered, but stays on the listings that have it.
 */
export function CategoryFeatures({ categoryId, categoryName }: { categoryId: string; categoryName: string }) {
  const { data, error, mutate } = useGet(KEY, () => api.GET("/v1/admin/category-features"), LIVE)
  const category = data?.items.find((candidate) => candidate.id === categoryId)
  const features = [...(category?.features ?? [])].sort((a, b) => a.position - b.position)
  return (
    <section className="flex flex-col gap-3" aria-label={`Характеристики: ${categoryName}`}>
      <h2 className="font-semibold">Характеристики позиций</h2>
      {error ? <LoadFailure message={fieldTextOf(error)} onRetry={() => mutate()} /> : null}
      {!data && !error ? <p className="text-sm text-muted-foreground">Загружаем…</p> : null}
      {features.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {features.map((feature, index) => (
            <FeatureCard key={feature.id} feature={feature} first={index === 0} last={index === features.length - 1} />
          ))}
        </ul>
      ) : null}
      <AddFeature categoryId={categoryId} categoryName={categoryName} />
    </section>
  )
}
