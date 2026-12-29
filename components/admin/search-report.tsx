"use client"

import { useState } from "react"
import { NoAccess } from "@/components/admin/no-access"
import { LoadFailure } from "@/components/load-failure"
import { Table } from "@/components/number-blocks"
import { api } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
import { useGet } from "@/lib/api/hooks"
import { ADMIN_PREFIX } from "@/lib/admin-hooks"
import { formatCount } from "@/lib/format"
import { SEARCH_AREA_LABELS, monthParamOf, monthValueOf } from "@/lib/statistics"

const QUIET = { shouldRetryOnError: false, revalidateOnFocus: false } as const
const REPORT_LIMIT = 200

function Report({ month, emptyOnly }: { month: string; emptyOnly: boolean }) {
  const { data, error, mutate } = useGet(`${ADMIN_PREFIX}search-${month}-${emptyOnly}`, () =>
    api.GET("/v1/admin/search-report", { params: { query: { month, emptyOnly, limit: REPORT_LIMIT } } }), QUIET)
  if (error?.status === 403) return <NoAccess />
  if (error) return <LoadFailure message={errorTextOf(error)} onRetry={() => mutate()} />
  if (!data) return <p className="text-sm text-muted-foreground">Загружаем…</p>
  if (data.items.length === 0) return <p className="text-sm text-muted-foreground">За этот месяц таких запросов нет.</p>
  return (
    <Table
      words
      name="Запросы за месяц, таблица"
      head={["Запрос", "Где искали", "Поисков", "Без результата"]}
      rows={data.items.map((item) => [item.query, SEARCH_AREA_LABELS[item.area], formatCount(item.searches), formatCount(item.empty)])}
    />
  )
}

/**
 * What people searched for in a month (ADR 0032), the most asked first, or only what found nothing: the gaps of the catalog. Queries
 * asked once go when their month is over.
 */
export function SearchReportView() {
  const [value, setValue] = useState(() => monthValueOf(new Date()))
  const [emptyOnly, setEmptyOnly] = useState(false)
  const month = monthParamOf(value)
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm">
          Месяц
          <input
            type="month"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            className="rounded-md border border-border bg-background px-2 py-1 outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={emptyOnly} onChange={(event) => setEmptyOnly(event.target.checked)} />
          Только без результата
        </label>
      </div>
      {month ? <Report month={month} emptyOnly={emptyOnly} /> : <p className="text-sm text-muted-foreground">Выберите месяц.</p>}
    </div>
  )
}
