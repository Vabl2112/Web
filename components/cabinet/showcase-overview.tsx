"use client"

import { useState } from "react"
import Link from "@/components/link"
import { Check, ChevronRight, ImagePlus, PackagePlus, SquarePen } from "lucide-react"
import { FormAlert } from "@/components/auth/form-alert"
import { WriteToTeam } from "@/components/beta-feedback"
import { ShowcaseStatusBadge, ReviewBadge } from "@/components/cabinet/badges"
import { CreatorGate } from "@/components/cabinet/creator-gate"
import { OrderPause } from "@/components/cabinet/order-pause"
import { EggImage } from "@/components/egg-image"
import { useChat } from "@/components/messaging/chat-provider"
import { Tile } from "@/components/number-blocks"
import { ShareButton } from "@/components/share-button"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { ApiError, errorTextOf, messageOf } from "@/lib/api/errors"
import { useGet } from "@/lib/api/hooks"
import { useSession } from "@/lib/auth/session"
import { MISSING_REQUIREMENTS, type MyCreatorProfile, canSubmit, countedForMinimum, showcaseStepsOf, suspensionText } from "@/lib/cabinet"
import { refreshCabinet, useChecklist, useMyListings, useMyPortfolio, useMyProfile } from "@/lib/cabinet-hooks"
import { placeOf } from "@/lib/catalog"
import { useFeatures } from "@/lib/features"
import { useInboxSummary } from "@/lib/messaging-hooks"
import { useOrderCounters } from "@/lib/orders-hooks"
import { comparisonOf, totalsOf } from "@/lib/statistics"
import { cn } from "@/lib/utils"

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

const WAITING =
  "flex min-h-14 items-center gap-3 rounded-xl border border-foreground/20 bg-card px-4 py-3 text-left transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"

/**
 * What waits for the master, first on the page (ADR 0061): the orders without an answer and the conversations not read, each a press away
 * from its place. People are told of nothing when nothing waits, but the block stays, so that the page does not jump.
 */
function WaitingForMe() {
  const { messaging, orders } = useFeatures()
  const { account } = useSession()
  const chat = useChat()
  const { data: inbox } = useInboxSummary(messaging && account !== null)
  const { data: counters } = useOrderCounters(orders && account !== null)
  if (!messaging && !orders) return null
  const known = (!messaging || inbox !== undefined) && (!orders || counters !== undefined)
  const unread = inbox?.unreadConversations ?? 0
  const waiting = counters?.waitingForMe ?? 0
  const row = (title: string, count: number) => (
    <>
      <span className="text-2xl font-semibold tabular-nums">{count}</span>
      <span className="min-w-0 flex-1 text-sm font-medium">{title}</span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
    </>
  )
  return (
    <section aria-labelledby="cabinet-waiting" className="flex flex-col gap-3">
      <h3 id="cabinet-waiting" className="font-semibold">
        Ждут вас
      </h3>
      <div className="grid min-h-14 gap-3 sm:grid-cols-2">
        {waiting > 0 ? (
          <Link href="/cabinet/orders" className={WAITING}>
            {row("Заказы ждут ответа", waiting)}
          </Link>
        ) : null}
        {unread > 0 ? (
          <button type="button" className={WAITING} onClick={() => chat.open()}>
            {row("Непрочитанные диалоги", unread)}
          </button>
        ) : null}
        {known && waiting === 0 && unread === 0 ? (
          <p className="flex items-center text-sm text-muted-foreground sm:col-span-2">Сейчас всё отвечено: новых заказов и сообщений нет.</p>
        ) : null}
      </div>
    </section>
  )
}

/**
 * What happened with a published showcase: the views and the presses of «Написать» of four weeks with the weeks before, and the
 * subscribers.
 */
function Summary() {
  // The key is the one of the statistics page for the same period, so the two share what was read.
  const { data: statistics } = useGet(
    `my-statistics-${SUMMARY_WEEKS}`,
    () => api.GET("/v1/me/statistics", { params: { query: { weeks: SUMMARY_WEEKS } } }),
    QUIET,
  )
  const totals = statistics ? totalsOf(statistics.weeks) : undefined
  return (
    <section aria-labelledby="cabinet-summary" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="cabinet-summary" className="font-semibold">
          За четыре недели
        </h3>
        <Link href="/cabinet/statistics" className="touch-area text-sm underline underline-offset-4">
          Вся статистика
        </Link>
      </div>
      <div className="grid min-h-28 grid-cols-2 gap-3 md:grid-cols-3">
        {statistics && totals ? (
          <>
            <Tile title="Просмотры" value={String(totals.views)} note={comparisonOf(totals.views, statistics.previous.views)} />
            <Tile title="Нажали «Написать»" value={String(totals.writes)} note={comparisonOf(totals.writes, statistics.previous.writes)} />
            <Tile title="Подписчики" value={String(statistics.subscribers)} />
          </>
        ) : null}
      </div>
    </section>
  )
}

function StepMarker({ number, done }: { number: number; done: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-full border text-sm font-medium",
        done ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground",
      )}
    >
      {done ? <Check className="size-4" /> : number}
    </span>
  )
}

/**
 * The way of a showcase that is not out yet to its review (ADR 0041): the steps in order, each with whether it is done and how far it
 * came, the button of the nearest step that is not done as the main one, and the submission as the last step. The steps can be done in
 * any order; what is done comes from the checklist of the API.
 */
function ShowcaseSteps({ profile }: { profile: MyCreatorProfile }) {
  const { change } = useMyProfile()
  const { data: checklist } = useChecklist()
  const { data: portfolio } = useMyPortfolio()
  const { data: listings } = useMyListings()
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  if (checklist === undefined) return null

  const steps = showcaseStepsOf(checklist.missing, {
    displayName: profile.displayName,
    categoryName: profile.category?.name,
    place: placeOf(profile),
    works: countedForMinimum(portfolio?.items),
    listings: countedForMinimum(listings?.items),
  })
  const next = steps.find((step) => !step.done)?.key
  const ready = checklist.ready && canSubmit(profile.status)
  const content = steps.filter((step) => step.key !== "SUBMIT")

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
      await refreshCabinet()
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="showcase-steps" className="flex flex-col gap-4 rounded-xl border border-border p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="showcase-steps" className="font-semibold">
          Как открыть витрину
        </h3>
        <span className="text-sm text-muted-foreground">
          Сделано {content.filter((step) => step.done).length} из {content.length}
        </span>
      </div>
      {failure ? <FormAlert message={failure} /> : null}
      <ol className="flex flex-col divide-y divide-border">
        {steps.map((step, index) => (
          <li key={step.key} className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <StepMarker number={index + 1} done={step.done} />
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="font-medium">
                  {step.title}
                  {step.done ? <span className="sr-only"> (сделано)</span> : null}
                </span>
                {step.notes.map((note) => (
                  <span key={note} className="text-sm break-words text-muted-foreground">
                    {note}
                  </span>
                ))}
              </div>
            </div>
            {step.key === "SUBMIT" ? (
              <Button className="ml-10 w-fit shrink-0 sm:ml-0" onClick={submit} disabled={busy || !ready}>
                {busy ? "Отправляем…" : "Отправить на проверку"}
              </Button>
            ) : step.href && step.action ? (
              <Button asChild size="sm" variant={step.key === next ? "default" : "outline"} className="ml-10 w-fit shrink-0 sm:ml-0">
                <Link href={step.href}>{step.action}</Link>
              </Button>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  )
}

/** A showcase published before the question of the place is asked to answer it (ADR 0065); it stays published all the same. */
function PlaceRequest() {
  return (
    <section
      aria-labelledby="cabinet-place"
      className="flex flex-col gap-3 rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 flex-col gap-1">
        <h3 id="cabinet-place" className="font-semibold">
          Где вы работаете?
        </h3>
        <p className="text-sm text-muted-foreground">
          Покупатели выбирают мастеров по городу, а у вашей витрины он не указан. Назовите город или отметьте, что работаете по всей стране.
        </p>
      </div>
      <Button asChild size="sm" className="w-fit shrink-0">
        <Link href="/cabinet/profile">Указать</Link>
      </Button>
    </section>
  )
}

function Overview({ profile }: { profile: MyCreatorProfile }) {
  // Nobody sees a hidden showcase, its master neither: there is no page to open.
  const hidden = profile.suspensionReasons.length > 0
  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-2xl font-semibold">{profile.displayName ?? "Витрина без названия"}</h2>
        {hidden ? <Badge variant="destructive">Скрыта</Badge> : <ShowcaseStatusBadge status={profile.status} />}
        {profile.status === "PUBLISHED" && !hidden ? (
          <>
            <Link href={`/creators/${profile.id}`} className="touch-area text-sm underline underline-offset-4">
              Открыть витрину
            </Link>
            <ShareButton path={`/creators/${profile.id}`} title={profile.displayName ?? "Витрина на EGG"} label="Поделиться витриной" size="sm" />
          </>
        ) : null}
      </div>
      {profile.suspensionReasons.map((reason) => (
        <FormAlert key={reason} message={suspensionText(reason, profile.suspensionNote)} />
      ))}
      {hidden ? (
        <WriteToTeam className="touch-area w-fit cursor-pointer text-sm underline underline-offset-4">Написать команде сайта</WriteToTeam>
      ) : null}
      {profile.status === "REJECTED" ? (
        <FormAlert message={`Витрина отклонена${profile.rejectionReason ? `: ${profile.rejectionReason}` : "."} Исправьте и отправьте её на проверку снова.`} />
      ) : null}
      {profile.status === "PENDING_REVIEW" ? (
        <FormAlert tone="info" message="Витрина на проверке, обычно это занимает до двух суток. Пока вы можете продолжать её наполнять." />
      ) : null}
      {profile.status === "PUBLISHED" && profile.changedSinceReview ? (
        <FormAlert tone="info" message="Вы изменили текст опубликованной витрины: правки уже видны посетителям, а команда проверит их позже." />
      ) : null}
      {profile.status === "PUBLISHED" && !placeOf(profile) ? <PlaceRequest /> : null}
      {profile.status === "PUBLISHED" ? (
        <>
          <WaitingForMe />
          <OrderPause profile={profile} />
          <QuickActions />
          <Summary />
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
      {canSubmit(profile.status) ? <ShowcaseSteps profile={profile} /> : null}
    </section>
  )
}

/**
 * The first page of the cabinet: the state of the showcase and why it was refused; for a draft or a refused showcase the steps to its review
 * (ADR 0041); for a published one what waits for an answer, the things a master does most often and the summary of four weeks.
 */
export function ShowcaseOverview() {
  return <CreatorGate>{(profile) => <Overview profile={profile} />}</CreatorGate>
}
