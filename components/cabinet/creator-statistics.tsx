"use client"

import { useState } from "react"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { FormAlert } from "@/components/auth/form-alert"
import { CreatorGate } from "@/components/cabinet/creator-gate"
import { Table, Tile } from "@/components/number-blocks"
import { type ChartConfig, ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import { api } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
import { pluralRu } from "@/lib/format"
import { useGet } from "@/lib/api/hooks"
import {
  DEFAULT_WEEKS,
  WEEK_CHOICES,
  comparisonOf,
  objectNameOf,
  replyTimeOf,
  shareOf,
  totalsOf,
  weekLabel,
  weeksOf,
} from "@/lib/statistics"
import { SOURCE_LABELS } from "@/lib/views"

const QUIET = { shouldRetryOnError: false, revalidateOnFocus: false } as const

const CHART_CONFIG = {
  views: { label: "Просмотры", color: "var(--chart-1)" },
  writes: { label: "«Написать»", color: "var(--chart-2)" },
} satisfies ChartConfig

/** The notes of a tile in one line; the empty ones are left out. */
function notes(...parts: (string | null | false)[]): string {
  return parts.filter(Boolean).join(" · ")
}

function Numbers({ weeks }: { weeks: number }) {
  // The key starts with `my-` as every read of the cabinet does (see `lib/cabinet-hooks.ts`).
  const { data, error } = useGet(`my-statistics-${weeks}`, () => api.GET("/v1/me/statistics", { params: { query: { weeks } } }), QUIET)
  if (error) return <FormAlert message={errorTextOf(error)} />
  if (!data) return <p className="text-sm text-muted-foreground">Загружаем…</p>
  const totals = totalsOf(data.weeks)
  const before = data.previous
  const replies = data.replies
  const rows = data.weeks.map((week) => ({ ...week, week: weekLabel(week.weekStart) }))
  const writeShare = shareOf(totals.writes, totals.views)
  const orderShare = shareOf(totals.orders, totals.conversations)
  return (
    <div className="flex flex-col gap-8">
      <section aria-label="Итого за период" className="grid gap-3 sm:grid-cols-3">
        <Tile title="Просмотры" value={String(totals.views)} note={comparisonOf(totals.views, before.views)} />
        <Tile
          title="Нажали «Написать»"
          value={String(totals.writes)}
          note={notes(writeShare && `${writeShare} от просмотров`, comparisonOf(totals.writes, before.writes))}
        />
        <Tile title="Новые диалоги" value={String(totals.conversations)} note={comparisonOf(totals.conversations, before.conversations)} />
        <Tile
          title="Заказы"
          value={String(totals.orders)}
          note={notes(orderShare && `${orderShare} от диалогов`, comparisonOf(totals.orders, before.orders))}
        />
        <Tile
          title="Новые подписчики"
          value={String(totals.subscribers)}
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
        <ChartContainer config={CHART_CONFIG} className="aspect-[2/1] w-full max-w-3xl">
          <BarChart data={rows}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="week" tickLine={false} axisLine={false} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="views" fill="var(--color-views)" radius={4} />
            <Bar dataKey="writes" fill="var(--color-writes)" radius={4} />
          </BarChart>
        </ChartContainer>
        <Table
          head={["Неделя", "Просмотры", "«Написать»", "Новые диалоги", "Заказы", "Подписчики"]}
          rows={rows.map((week) => [
            week.week,
            String(week.views),
            String(week.writes),
            String(week.conversations),
            String(week.orders),
            String(week.subscribers),
          ])}
        />
      </section>
      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Позиции и посты</h2>
        {data.objects.length > 0 ? (
          <Table
            head={["Что", "Просмотры", "«Написать»"]}
            rows={data.objects.map((part) => [objectNameOf(part), String(part.views), String(part.writes)])}
            keys={data.objects.map((part) => part.id)}
          />
        ) : (
          <p className="text-sm text-muted-foreground">За этот период ни позиции, ни посты не смотрели.</p>
        )}
      </section>
      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Откуда приходят</h2>
        {data.sources.length > 0 ? (
          <Table head={["Источник", "Просмотры"]} rows={data.sources.map((entry) => [SOURCE_LABELS[entry.source], String(entry.views)])} />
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
