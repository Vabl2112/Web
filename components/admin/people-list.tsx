"use client"

import { useEffect, useId, useRef, useState } from "react"
import Link from "@/components/link"
import useSWRInfinite from "swr/infinite"
import { DecisionHistory } from "@/components/admin/decision-history"
import { NoAccess } from "@/components/admin/no-access"
import { ReasonDialog } from "@/components/admin/reason-dialog"
import { FormAlert } from "@/components/auth/form-alert"
import { ShowcaseStatusBadge } from "@/components/cabinet/badges"
import { EmptyState, MoreButton } from "@/components/catalog/more-button"
import { LoadFailure } from "@/components/load-failure"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { refreshAdmin } from "@/lib/admin-hooks"
import { type Page, unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { type ApiError, errorTextOf } from "@/lib/api/errors"
import { ACCOUNT_STATUS_LABELS, type AdminUser, MAX_PEOPLE_QUERY, PEOPLE_PAGE, nobodyText, peopleQueryOf, tooShortText } from "@/lib/people"

const PAUSE_MS = 350
const registeredAt = new Intl.DateTimeFormat("ru-RU", { dateStyle: "short" })

/** The accounts page after page by the cursor. The key is an array, so the refresh of the other lists of the administration skips it. */
function usePeople(query: string | undefined, suspendedOnly: boolean) {
  return useSWRInfinite<Page<AdminUser>, ApiError>(
    (index, previous: Page<AdminUser> | null) => {
      if (index > 0 && !previous?.nextCursor) return null
      return ["people", query ?? "", suspendedOnly, index === 0 ? "" : previous?.nextCursor]
    },
    (key: readonly unknown[]) => {
      const cursor = key[3] as string
      return unwrap(
        api.GET("/v1/admin/users", {
          params: { query: { suspendedOnly, limit: PEOPLE_PAGE, ...(query ? { q: query } : {}), ...(cursor ? { cursor } : {}) } },
        }),
      )
    },
    { shouldRetryOnError: false, revalidateOnFocus: false, keepPreviousData: true },
  )
}

interface PersonProps {
  person: AdminUser
  busy: boolean
  onSuspend(): void
  onUnsuspend(): void
}

function Person({ person, busy, onSuspend, onUnsuspend }: PersonProps) {
  const { showcase } = person
  const suspended = person.status === "SUSPENDED"
  const [historyOpen, setHistoryOpen] = useState(false)
  const history = useId()
  return (
    <li className="flex flex-wrap items-start gap-3 p-4" aria-label={person.email}>
      <div className="flex min-w-0 flex-1 basis-64 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{person.name}</span>
          {person.admin ? <Badge variant="secondary">Администратор</Badge> : null}
          {suspended ? <Badge variant="destructive">{ACCOUNT_STATUS_LABELS.SUSPENDED}</Badge> : null}
          {person.emailVerified ? null : <Badge variant="outline">Почта не подтверждена</Badge>}
        </div>
        <span className="text-sm break-all text-muted-foreground">{person.email}</span>
        <span className="text-sm text-muted-foreground">Регистрация {registeredAt.format(new Date(person.createdAt))}</span>
        {showcase ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Link href={`/admin/moderation/${showcase.id}`} className="underline underline-offset-4">
              {showcase.displayName ?? "Витрина без названия"}
            </Link>
            <ShowcaseStatusBadge status={showcase.status} />
            {showcase.suspended ? <Badge variant="destructive">Скрыта</Badge> : null}
          </div>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" aria-expanded={historyOpen} aria-controls={historyOpen ? history : undefined} onClick={() => setHistoryOpen(!historyOpen)}>
          {historyOpen ? "Скрыть историю" : "История решений"}
        </Button>
        {person.admin ? null : (
          <Button variant="outline" size="sm" disabled={busy} onClick={suspended ? onUnsuspend : onSuspend}>
            {suspended ? "Снять приостановку" : "Приостановить…"}
          </Button>
        )}
      </div>
      {historyOpen ? (
        <div id={history} className="basis-full rounded-lg border border-border p-3">
          <DecisionHistory userId={person.id} />
        </div>
      ) : null}
    </li>
  )
}

/**
 * The accounts for an administrator (ADR 0043): the newest first, or those found by the address, the name or the name of the showcase. The
 * query stays out of the address of the page: it is often somebody's e-mail, and addresses stay in the history of the browser.
 */
export function PeopleList() {
  const [text, setText] = useState("")
  const [query, setQuery] = useState<string | undefined>(undefined)
  const [suspendedOnly, setSuspendedOnly] = useState(false)
  const [asked, setAsked] = useState<AdminUser | null>(null)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const { data, error, isLoading, isValidating, size, setSize, mutate } = usePeople(query, suspendedOnly)
  if (error?.status === 403) return <NoAccess />

  const search = (value: string) => {
    clearTimeout(timer.current)
    setQuery(peopleQueryOf(value))
  }
  const type = (value: string) => {
    setText(value)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => search(value), PAUSE_MS)
  }

  /** The list and the open cards of moderation show the account as it is after the decision. */
  const reread = () => Promise.all([mutate(), refreshAdmin()])

  const unsuspend = async (person: AdminUser) => {
    setBusy(true)
    setFailure(null)
    try {
      await unwrap(api.POST("/v1/admin/users/{id}/unsuspend", { params: { path: { id: person.id } } }))
      await reread()
    } catch (reason) {
      setFailure(errorTextOf(reason))
    } finally {
      setBusy(false)
    }
  }

  const suspend = async (reason: string) => {
    if (asked === null) return
    await unwrap(api.POST("/v1/admin/users/{id}/suspend", { params: { path: { id: asked.id } }, body: { reason } }))
    await reread()
  }

  const people = data?.flatMap((page) => page.items) ?? []
  const loadingMore = isValidating && size > (data?.length ?? 0)
  return (
    <section className="flex flex-col gap-4">
      <form
        role="search"
        className="flex flex-wrap items-center gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          search(text)
        }}
      >
        <Input
          type="search"
          value={text}
          maxLength={MAX_PEOPLE_QUERY}
          placeholder="Почта, имя или название витрины"
          aria-label="Найти человека"
          autoComplete="off"
          className="sm:max-w-md"
          onChange={(event) => type(event.target.value)}
        />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={suspendedOnly} onChange={(event) => setSuspendedOnly(event.target.checked)} />
          Только приостановленные
        </label>
      </form>
      <p role="status" className="text-sm text-muted-foreground empty:hidden">
        {tooShortText(text)}
      </p>
      {failure ? <FormAlert message={failure} /> : null}
      {error && !data ? <LoadFailure message={errorTextOf(error)} onRetry={() => mutate()} /> : null}
      {isLoading && !data ? <p className="text-sm text-muted-foreground">Загружаем…</p> : null}
      {data && people.length === 0 ? <EmptyState>{nobodyText(query, suspendedOnly)}</EmptyState> : null}
      {people.length > 0 ? (
        <ul aria-label="Аккаунты" className="flex flex-col divide-y divide-border rounded-xl border border-border">
          {people.map((person) => (
            <Person key={person.id} person={person} busy={busy} onSuspend={() => setAsked(person)} onUnsuspend={() => void unsuspend(person)} />
          ))}
        </ul>
      ) : null}
      <MoreButton
        hasMore={Boolean(data?.[data.length - 1]?.nextCursor)}
        loading={loadingMore}
        failure={error && data ? errorTextOf(error) : null}
        onMore={() => void setSize(size + 1)}
      />
      <ReasonDialog
        open={asked !== null}
        title="Приостановить аккаунт"
        description={`${asked?.name ?? ""} (${asked?.email ?? ""}) не сможет войти, витрина будет скрыта. Причину человек получит письмом.`}
        confirmLabel="Приостановить"
        onConfirm={suspend}
        onClose={() => setAsked(null)}
      />
    </section>
  )
}
