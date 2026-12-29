"use client"

import { useState } from "react"
import { LoadFailure } from "@/components/load-failure"
import { Button } from "@/components/ui/button"
import { decisionsKey } from "@/lib/admin-hooks"
import { api } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
import { useGet } from "@/lib/api/hooks"
import { type AdminDecision, LATEST_DECISIONS, MOST_DECISIONS, decisionText } from "@/lib/decisions"
import { formatOrderMoment } from "@/lib/orders"

function Decision({ decision }: { decision: AdminDecision }) {
  return (
    <li className="flex flex-col gap-0.5">
      <span>{decisionText(decision)}</span>
      {decision.reason ? <span className="whitespace-pre-line wrap-anywhere">Причина: {decision.reason}</span> : null}
      <span className="text-muted-foreground">
        <time dateTime={decision.at}>{formatOrderMoment(decision.at)}</time>
        {decision.actorName ? `, ${decision.actorName}` : ""}
      </span>
    </li>
  )
}

/** What was decided about a person (ADR 0066): their showcase, account, requests, reviews and the complaints about them. */
export function DecisionHistory({ userId }: { userId: string }) {
  const [limit, setLimit] = useState(LATEST_DECISIONS)
  const { data, error, mutate } = useGet(decisionsKey(userId, limit), () => api.GET("/v1/admin/users/{id}/decisions", { params: { path: { id: userId }, query: { limit } } }), {
    shouldRetryOnError: false,
    revalidateOnFocus: false,
    keepPreviousData: true,
  })
  if (error?.status === 404) return <p className="text-sm text-muted-foreground">Аккаунт удалён, истории больше нет.</p>
  if (error) return <LoadFailure message={errorTextOf(error)} onRetry={() => mutate()} />
  if (!data) return <p className="text-sm text-muted-foreground">Загружаем…</p>
  if (data.items.length === 0) return <p className="text-sm text-muted-foreground">Решений ещё не было.</p>
  return (
    <div className="flex flex-col gap-3 text-sm">
      <ol aria-label="История решений" className="flex flex-col gap-3">
        {data.items.map((decision) => (
          <Decision key={decision.id} decision={decision} />
        ))}
      </ol>
      {data.nextCursor && limit < MOST_DECISIONS ? (
        <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => setLimit(MOST_DECISIONS)}>
          Показать остальные
        </Button>
      ) : null}
      {data.nextCursor && data.items.length === MOST_DECISIONS ? <p className="text-muted-foreground">Показаны последние {MOST_DECISIONS} решений.</p> : null}
    </div>
  )
}
