"use client"

import { useState } from "react"
import { useCodeReady } from "@/components/auth/early-form"
import { BarChart } from "@/components/bar-chart"
import { CreatorGate } from "@/components/cabinet/creator-gate"
import { LoadFailure } from "@/components/load-failure"
import { Table, Tile } from "@/components/number-blocks"
import { errorTextOf } from "@/lib/api/errors"
import { formatCount, pluralRu } from "@/lib/format"
import { useMyStatistics } from "@/lib/cabinet-hooks"
import {
  DEFAULT_WEEKS,
  WEEK_CHOICES,
  comparisonOf,
  objectNameOf,
  replyTimeOf,
  shareOf,
  totalsOf,
  weekLabel,
  weekTick,
  weeksOf,
} from "@/lib/statistics"
import { SOURCE_LABELS } from "@/lib/views"

const SERIES = [
  { key: "views", label: "Просмотры", color: "bg-chart-1" },
  { key: "writes", label: "«Написать»", color: "bg-chart-2" },
] as const

/** The notes of a tile in one line; the empty ones are left out. */
function notes(...parts: (string | null | false)[]): string {
  return parts.filter(Boolean).join(" · ")
}

function Numbers({ weeks }: { weeks: number }) {
  const { data, error, mutate } = useMyStatistics(weeks)
  if (error) return <LoadFailure message={errorTextOf(error)} onRetry={() => mutate()} />
  if (!data) return <p className="text-sm text-muted-foreground">Загружаем…</p>
  const totals = totalsOf(data.weeks)
  const before = data.previous
  const replies = data.replies
  const rows = data.weeks.map((week) => ({ ...week, week: weekLabel(week.weekStart) }))
  const writeShare = shareOf(totals.writes, totals.views)
  const orderShare = shareOf(totals.orders, totals.conversations)
  return (
    <div className="flex flex-col gap-8">
      <section aria-label="Итого за период" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Tile title="Просмотры" value={formatCount(totals.views)} note={comparisonOf(totals.views, before.views)} />
        <Tile
          title="Нажали «Написать»"
          value={formatCount(totals.writes)}
          note={notes(writeShare && `${writeShare} от просмотров`, comparisonOf(totals.writes, before.writes))}
        />
        <Tile title="Новые диалоги" value={formatCount(totals.conversations)} note={comparisonOf(totals.conversations, before.conversations)} />
        <Tile
          title="Заказы"
          value={formatCount(totals.orders)}
          note={notes(orderShare && `${orderShare} от диалогов`, comparisonOf(totals.orders, before.orders))}
        />
        <Tile
          title="Новые подписчики"
          value={formatCount(totals.subscribers)}
          note={notes(`всего ${data.subscribers}`, comparisonOf(totals.subscribers, before.subscribers))}
        />
        <Tile
          title="Ответы на диалоги"
          value={replies.conversations > 0 ? `${replies.answered} из ${replies.conversations}` : "—"}
          note={
            replies.medianReplyMinutes === undefined
              ? "за период нет диалогов с ответом"
              : `обычно отвечаете за ${replyTimeOf(replies.medianReplyMinutes)}`
          }
        />
      </section>
      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">По неделям</h2>
        <BarChart label="Просмотры и нажатия «Написать» по неделям" rows={rows} nameOf={(row) => row.week} tickOf={(row) => weekTick(row.weekStart)} series={SERIES} />
        <Table
          name="По неделям, таблица"
          head={["Неделя", "Просмотры", "«Написать»", "Новые диалоги", "Заказы", "Подписчики"]}
          rows={rows.map((week) => [
            week.week,
            formatCount(week.views),
            formatCount(week.writes),
            formatCount(week.conversations),
            formatCount(week.orders),
            formatCount(week.subscribers),
          ])}
        />
      </section>
      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Позиции и посты</h2>
        {data.objects.length > 0 ? (
          <Table
            words
            name="Позиции и посты, таблица"
            head={["Что", "Просмотры", "«Написать»"]}
            rows={data.objects.map((part) => [objectNameOf(part), formatCount(part.views), formatCount(part.writes)])}
            keys={data.objects.map((part) => part.id)}
          />
        ) : (
          <p className="text-sm text-muted-foreground">За этот период ни позиции, ни посты не смотрели.</p>
        )}
      </section>
      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Откуда приходят</h2>
        {data.sources.length > 0 ? (
          <Table name="Источники просмотров, таблица" head={["Источник", "Просмотры"]} rows={data.sources.map((entry) => [SOURCE_LABELS[entry.source], formatCount(entry.views)])} />
        ) : (
          <p className="text-sm text-muted-foreground">За этот период витрину ещё не смотрели.</p>
        )}
      </section>
    </div>
  )
}

/**
 * The statistics of a showcase (ADR 0032): how many people opened it, its listings and posts, how many pressed «Написать», and the
 * conversations and orders that came, by week. A person counts once a day; nobody is named.
 */
export function CreatorStatisticsView() {
  const [weeks, setWeeks] = useState(DEFAULT_WEEKS)
  // The numbers are there before the code of the page: until it arrives another period could be chosen, but would not be read.
  const ready = useCodeReady()
  return (
    <CreatorGate>
      {() => (
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h2 className="text-2xl font-semibold">Статистика</h2>
              <p className="text-sm text-muted-foreground">
                Просмотры витрины, позиций и постов. Каждый человек считается один раз в день; кто именно смотрел, не хранится.
              </p>
            </div>
            <label className="flex items-center gap-2 text-sm">
              Период
              <select
                value={weeks}
                disabled={!ready}
                onChange={(event) => setWeeks(weeksOf(event.target.value))}
                className="rounded-md border border-border bg-background px-2 py-1 pointer-coarse:min-h-11"
              >
                {WEEK_CHOICES.map((choice) => (
                  <option key={choice} value={choice}>
                    {choice} {pluralRu(choice, ["неделя", "недели", "недель"])}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <Numbers weeks={weeks} />
        </div>
      )}
    </CreatorGate>
  )
}
