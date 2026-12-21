"use client"

import { useState } from "react"
import Link from "next/link"
import { ImagePlus, PackagePlus, SquarePen } from "lucide-react"
import { FormAlert } from "@/components/auth/form-alert"
import { ShowcaseStatusBadge, ReviewBadge } from "@/components/cabinet/badges"
import { CreatorGate } from "@/components/cabinet/creator-gate"
import { EggImage } from "@/components/egg-image"
import { Tile } from "@/components/number-blocks"
import { Button } from "@/components/ui/button"
import { unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { ApiError, errorTextOf, messageOf } from "@/lib/api/errors"
import { useGet } from "@/lib/api/hooks"
import { useSession } from "@/lib/auth/session"
import { MISSING_REQUIREMENTS, type MyCreatorProfile, SUSPENSION_LABELS, canSubmit } from "@/lib/cabinet"
import { refreshCabinet, useChecklist, useMyProfile } from "@/lib/cabinet-hooks"
import { useFeatures } from "@/lib/features"
import { useInboxSummary } from "@/lib/messaging-hooks"
import { useOrderCounters } from "@/lib/orders-hooks"
import { comparisonOf, totalsOf } from "@/lib/statistics"

/** The period of the summary; the statistics page shows any other. */
const SUMMARY_WEEKS = 4
const QUIET = { shouldRetryOnError: false, revalidateOnFocus: false } as const

/** The things a master does most often, one press from the first page of the cabinet. */
const QUICK_ACTIONS = [
  { href: "/cabinet/portfolio", label: "Добавить работу", icon: ImagePlus },
  { href: "/cabinet/listings", label: "Добавить позицию", icon: PackagePlus },
  { href: "/cabinet/posts", label: "Написать пост", icon: SquarePen },
] as const

function QuickActions() {
  return (
    <nav aria-label="Быстрые действия" className="flex flex-wrap gap-2">
      {QUICK_ACTIONS.map(({ href, label, icon: Icon }) => (
        <Button key={href} asChild variant="outline" size="sm" className="gap-2">
          <Link href={href}>
            <Icon aria-hidden className="size-4" />
            {label}
          </Link>
        </Button>
      ))}
    </nav>
  )
}

/**
 * What happened with a published showcase: the views and the presses of «Написать» of four weeks with the weeks before, the subscribers,
 * the conversations not read yet and the orders that wait for an answer. A number the API did not give is left out, not shown as zero.
 */
function Summary() {
  const { messaging, orders } = useFeatures()
  const { account } = useSession()
  // The key is the one of the statistics page for the same period, so the two share what was read.
  const { data: statistics } = useGet(
    `my-statistics-${SUMMARY_WEEKS}`,
    () => api.GET("/v1/me/statistics", { params: { query: { weeks: SUMMARY_WEEKS } } }),
    QUIET,
  )
  const { data: inbox } = useInboxSummary(messaging && account !== null)
  const { data: counters } = useOrderCounters(orders && account !== null)
  const totals = statistics ? totalsOf(statistics.weeks) : undefined
  return (
    <section aria-labelledby="cabinet-summary" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="cabinet-summary" className="font-semibold">
          За четыре недели
        </h3>
        <Link href="/cabinet/statistics" className="text-sm underline underline-offset-4">
          Вся статистика
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {statistics && totals ? (
          <>
            <Tile title="Просмотры" value={String(totals.views)} note={comparisonOf(totals.views, statistics.previous.views)} />
            <Tile title="Нажали «Написать»" value={String(totals.writes)} note={comparisonOf(totals.writes, statistics.previous.writes)} />
            <Tile title="Подписчики" value={String(statistics.subscribers)} />
          </>
        ) : null}
        {inbox ? <Tile title="Непрочитанные диалоги" value={String(inbox.unreadConversations)} /> : null}
        {counters ? <Tile title="Заказы ждут ответа" value={String(counters.waitingForMe)} /> : null}
      </div>
    </section>
  )
}

function Checklist() {
  const { data } = useChecklist()
  if (data === undefined) return null
  if (data.ready) return <FormAlert tone="info" message="Всё готово: витрину можно отправить на проверку." />
  return (
    <div className="flex flex-col gap-2">
      <h3 className="font-medium">Чтобы отправить витрину на проверку:</h3>
      <ul className="flex flex-col gap-1 text-sm">
        {data.missing.map((item) => (
          <li key={item}>
            <Link href={MISSING_REQUIREMENTS[item].href} className="underline underline-offset-4">
              {MISSING_REQUIREMENTS[item].text}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function SubmitBlock({ profile }: { profile: MyCreatorProfile }) {
  const { change } = useMyProfile()
  const { data } = useChecklist()
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const submit = async () => {
    setBusy(true)
    setFailure(null)
    try {
      const updated = await unwrap(api.POST("/v1/me/creator-profile/submit"))
      await change(updated, { revalidate: false })
      await refreshCabinet()
    } catch (error) {
      const missing = error instanceof ApiError ? (error.problem?.missing ?? []) : []
      setFailure(
        missing.length > 0 ? `${messageOf(error as ApiError)} ${missing.map((item) => MISSING_REQUIREMENTS[item].text).join("; ")}.` : errorTextOf(error),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border p-4">
      <Checklist />
      {failure ? <FormAlert message={failure} /> : null}
      <Button className="w-fit" onClick={submit} disabled={busy || data?.ready !== true || !canSubmit(profile.status)}>
        {busy ? "Отправляем…" : "Отправить на проверку"}
      </Button>
    </div>
  )
}

function Overview({ profile }: { profile: MyCreatorProfile }) {
  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-2xl font-semibold">{profile.displayName ?? "Витрина без названия"}</h2>
        <ShowcaseStatusBadge status={profile.status} />
        {profile.status === "PUBLISHED" ? (
          <Link href={`/creators/${profile.id}`} className="text-sm underline underline-offset-4">
            Открыть витрину
          </Link>
        ) : null}
      </div>
      {profile.suspensionReasons.map((reason) => (
        <FormAlert key={reason} message={SUSPENSION_LABELS[reason]} />
      ))}
      {profile.status === "REJECTED" ? (
        <FormAlert message={`Витрина отклонена${profile.rejectionReason ? `: ${profile.rejectionReason}` : "."} Исправьте и отправьте её на проверку снова.`} />
      ) : null}
      {profile.status === "PENDING_REVIEW" ? (
        <FormAlert tone="info" message="Витрина на проверке, обычно это занимает до двух суток. Пока вы можете продолжать её наполнять." />
      ) : null}
      {profile.status === "PUBLISHED" && profile.changedSinceReview ? (
        <FormAlert tone="info" message="Вы изменили текст опубликованной витрины: правки уже видны посетителям, а команда проверит их позже." />
      ) : null}
      {profile.status === "PUBLISHED" ? (
        <>
          <Summary />
          <QuickActions />
        </>
      ) : null}
      {profile.pendingAvatar ? (
        <div className="flex items-center gap-4">
          <EggImage image={profile.pendingAvatar.image} alt="" sizes="64px" className="size-16 rounded-full object-cover" />
          <div className="flex flex-col gap-1 text-sm">
            <span>Новый аватар</span>
            <ReviewBadge status={profile.pendingAvatar.reviewStatus} />
            {profile.pendingAvatar.rejectionReason ? <span className="text-destructive">{profile.pendingAvatar.rejectionReason}</span> : null}
          </div>
        </div>
      ) : null}
      {canSubmit(profile.status) ? <SubmitBlock profile={profile} /> : null}
      {/* Until the showcase is out, what it lacks comes first; the quick ways to fill it follow. */}
      {profile.status !== "PUBLISHED" ? <QuickActions /> : null}
    </section>
  )
}

/**
 * The first page of the cabinet: the state of the showcase, why it was refused, what is missing and the button to send it to review; for a
 * published showcase the summary of four weeks; and the things a master does most often.
 */
export function ShowcaseOverview() {
  return <CreatorGate>{(profile) => <Overview profile={profile} />}</CreatorGate>
}
