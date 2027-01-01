"use client"

import { type FormEvent, useState } from "react"
import { ChevronDown, Eye, EyeOff, Pencil, Plus } from "lucide-react"
import { CategoryFeatures, MoveButtons, SmallButton, askName, useChange } from "@/components/admin/category-features"
import { NoAccess } from "@/components/admin/no-access"
import { FormAlert } from "@/components/auth/form-alert"
import { LoadFailure } from "@/components/load-failure"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ADMIN_PREFIX } from "@/lib/admin-hooks"
import { unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { fieldTextOf } from "@/lib/api/errors"
import { useGet } from "@/lib/api/hooks"
import type { components } from "@/lib/api/schema"
import { pluralRu } from "@/lib/format"
import { cn } from "@/lib/utils"

type AdminCategory = components["schemas"]["AdminCategory"]
/** A category or a subcategory: they are renamed, moved and hidden in the same way. */
type Node = components["schemas"]["AdminSubcategory"]

const MAX_NAME = 80
// Every change sends the whole entry, so the list is read again on the return to the tab: another window may have changed it (ADR 0084).
const LIVE = { shouldRetryOnError: false, revalidateOnFocus: true } as const

const putCategory = (node: Node, change: Partial<Pick<Node, "name" | "hidden">>) =>
  unwrap(
    api.PUT("/v1/admin/categories/{id}", {
      params: { path: { id: node.id } },
      body: { name: change.name ?? node.name, position: node.position, hidden: change.hidden ?? node.hidden },
    }),
  )

interface NodeActionsProps {
  node: Node
  first: boolean
  last: boolean
  change: ReturnType<typeof useChange>
}

/** Up, down, rename, hide: what the administrator does with one name of the tree. */
function NodeActions({ node, first, last, change: { busy, run } }: NodeActionsProps) {
  return (
    <div className="ml-auto flex items-center">
      <MoveButtons
        of={node.name}
        first={first}
        last={last}
        busy={busy}
        onMove={(direction) => void run(() => unwrap(api.POST("/v1/admin/categories/{id}/move", { params: { path: { id: node.id } }, body: { direction } })))}
      />
      <SmallButton
        label="Переименовать"
        of={node.name}
        disabled={busy}
        onClick={() => {
          const name = askName(node.name)
          if (name) void run(() => putCategory(node, { name }))
        }}
      >
        <Pencil aria-hidden className="size-4" />
      </SmallButton>
      <SmallButton
        label={node.hidden ? "Показать" : "Скрыть"}
        of={node.name}
        disabled={busy}
        onClick={() => void run(() => putCategory(node, { hidden: !node.hidden }))}
      >
        {/* The eye says how it is now; the name of the button says what a press does. */}
        {node.hidden ? <EyeOff aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
      </SmallButton>
    </div>
  )
}

/** The form of a new category, or of a new subcategory of `parent`. */
function AddCategory({ parent }: { parent?: AdminCategory }) {
  const [name, setName] = useState("")
  const { failure, busy, run } = useChange()
  const label = parent ? `Новая подкатегория: ${parent.name}` : "Новая категория"
  const add = async (event: FormEvent) => {
    event.preventDefault()
    if (name.trim() === "") return
    const done = await run(() =>
      unwrap(api.POST("/v1/admin/categories", { body: { name: name.trim(), ...(parent ? { parentId: parent.id } : {}) } })),
    )
    if (done) setName("")
  }
  return (
    <form onSubmit={add} aria-label={label} className="flex flex-col gap-1">
      <div className="flex max-w-md gap-2">
        <Input
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={MAX_NAME}
          placeholder={parent ? "Новая подкатегория" : "Новая категория"}
          aria-label={label}
          className="h-9"
        />
        <Button type="submit" size="sm" variant="outline" className="h-9" disabled={busy}>
          <Plus aria-hidden className="size-4" />
          Добавить
        </Button>
      </div>
      {failure ? <p className="text-sm text-destructive">{failure}</p> : null}
    </form>
  )
}

function CategoryCard({ category, first, last }: { category: AdminCategory; first: boolean; last: boolean }) {
  const change = useChange()
  const shown = category.children.filter((child) => !child.hidden).length
  return (
    <details className={cn("group rounded-2xl border border-border bg-card", category.hidden && "bg-muted/40")}>
      <summary className="flex cursor-pointer list-none items-center gap-2 p-4 [&::-webkit-details-marker]:hidden">
        <span className={cn("min-w-0 font-semibold sm:text-lg", category.hidden && "text-muted-foreground")}>{category.name}</span>
        {category.hidden ? <Badge variant="outline">скрыта</Badge> : null}
        <span className="ml-auto shrink-0 text-sm text-muted-foreground">
          {shown === 0 ? "без подкатегорий" : `${shown} ${pluralRu(shown, ["подкатегория", "подкатегории", "подкатегорий"])}`}
        </span>
        <ChevronDown aria-hidden className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="flex flex-col gap-6 border-t border-border p-4">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          {category.hidden ? "Категорию нельзя выбрать. Там, где она уже стоит, она остаётся." : "Место, название и видимость категории"}
          <NodeActions node={category} first={first} last={last} change={change} />
        </div>
        {change.failure ? <FormAlert message={change.failure} /> : null}
        <section className="flex flex-col gap-3" aria-label={`Подкатегории: ${category.name}`}>
          <h2 className="font-semibold">Подкатегории</h2>
          {category.children.length > 0 ? (
            <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
              {category.children.map((child, index) => (
                <li key={child.id} className="flex flex-wrap items-center gap-x-2 px-3 py-1.5 text-sm">
                  <span className={cn("min-w-0 break-words", child.hidden && "text-muted-foreground")}>{child.name}</span>
                  {child.hidden ? <Badge variant="outline">скрыта</Badge> : null}
                  <NodeActions node={child} first={index === 0} last={index === category.children.length - 1} change={change} />
                </li>
              ))}
            </ul>
          ) : null}
          <AddCategory parent={category} />
        </section>
        {category.hidden ? null : <CategoryFeatures categoryId={category.id} categoryName={category.name} />}
      </div>
    </details>
  )
}

/**
 * The tree of categories the administrator keeps (ADR 0044), each with its subcategories and features. Nothing is deleted: a hidden
 * category is no longer offered, but stays on the showcases, listings and works that have it.
 */
export function CategoryTree() {
  const { data, error, mutate } = useGet(`${ADMIN_PREFIX}categories`, () => api.GET("/v1/admin/categories"), LIVE)
  if (error?.status === 403) return <NoAccess />
  if (error) return <LoadFailure message={fieldTextOf(error)} onRetry={() => mutate()} />
  if (!data) return <p className="text-sm text-muted-foreground">Загружаем…</p>
  return (
    <div className="flex flex-col gap-4">
      {data.items.map((category, index) => (
        <CategoryCard key={category.id} category={category} first={index === 0} last={index === data.items.length - 1} />
      ))}
      <AddCategory />
    </div>
  )
}
