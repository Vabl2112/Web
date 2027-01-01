"use client"

import { useState } from "react"
import Link from "@/components/link"
import { ReasonDialog } from "@/components/admin/reason-dialog"
import { FormAlert } from "@/components/auth/form-alert"
import { NotForYou } from "@/components/auth/not-for-you"
import { ComplaintButton } from "@/components/complaint-button"
import { LoadFailure } from "@/components/load-failure"
import { PhotoTiles } from "@/components/photo-tiles"
import { useQuestion } from "@/components/question"
import { BidList } from "@/components/tenders/bid-list"
import { BidPanel } from "@/components/tenders/bid-panel"
import { TenderStateBadge, buyerText } from "@/components/tenders/tender-summary"
import { TendersGate } from "@/components/tenders/tenders-gate"
import { Button } from "@/components/ui/button"
import { useSeenNotices } from "@/hooks/use-push"
import { refreshAdmin } from "@/lib/admin-hooks"
import { expectOk } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
import { useSession } from "@/lib/auth/session"
import { formatPrice } from "@/lib/format"
import { formatOrderDate, formatOrderMoment } from "@/lib/orders"
import { TENDERS_PATH, type Tender, outcomeText, tenderErrorText, tendersHref, titleOf } from "@/lib/tenders"
import { refreshTenders, useTender } from "@/lib/tenders-hooks"
import { useTimeZone } from "@/lib/use-time-zone"

/** The facts of a request as pairs; what the buyer has not named is said in words, so a master does not guess. */
function factsOf(tender: Tender, timeZone: string | undefined): [string, string][] {
  return [
    ...(tender.mine ? [] : ([["Покупатель", buyerText(tender)]] as [string, string][])),
    ["Категория", tender.category.name],
    // A master who answered a request that is taken down gets it without its terms; "any city" would then be untrue.
    ...(tender.title
      ? ([
          ["Город", tender.city?.name ?? "Любой"],
          ["Бюджет", tender.budgetMinor === undefined ? "Не указан" : `До ${formatPrice(tender.budgetMinor, tender.currency)}`],
        ] as [string, string][])
      : []),
    ...(tender.wantedBy ? ([["Желательно к", formatOrderDate(tender.wantedBy)]] as [string, string][]) : []),
    ["Размещена", formatOrderMoment(tender.createdAt, timeZone)],
    ...(tender.reopenedAt ? ([["Открыта снова", formatOrderMoment(tender.reopenedAt, timeZone)]] as [string, string][]) : []),
    ...(tender.closesAt ? ([["Открыта до", formatOrderMoment(tender.closesAt, timeZone)]] as [string, string][]) : []),
    ["Откликов", String(tender.bidCount)],
  ]
}

/** "Закрыть заявку": for the author who has changed their mind or found a master elsewhere. */
function CloseButton({ tender }: { tender: Tender }) {
  const [busy, setBusy] = useState(false)
  const [ask, question] = useQuestion()
  const [failure, setFailure] = useState<string | null>(null)

  const close = async () => {
    if (!(await ask({ title: "Закрыть заявку?", text: "Мастера больше не смогут откликнуться, открыть её снова нельзя.", yes: "Закрыть" }))) return
    setBusy(true)
    setFailure(null)
    try {
      await expectOk(api.POST("/v1/tenders/{id}/close", { params: { path: { id: tender.id } } }))
    } catch (error) {
      setFailure(tenderErrorText(error))
    }
    await refreshTenders()
    setBusy(false)
  }

  return (
    <>
      {failure ? <FormAlert message={failure} /> : null}
      {question}
      <Button type="button" variant="outline" className="w-fit" disabled={busy} onClick={() => void close()}>
        Закрыть заявку
      </Button>
    </>
  )
}

/** "Открыть заявку снова" after its order was cancelled (ADR 0063): it is among the new ones again, with the answers it had. */
function ReopenButton({ tender }: { tender: Tender }) {
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const reopen = async () => {
    setBusy(true)
    setFailure(null)
    try {
      await expectOk(api.POST("/v1/tenders/{id}/reopen", { params: { path: { id: tender.id } } }))
    } catch (error) {
      setFailure(tenderErrorText(error))
    }
    await refreshTenders()
    setBusy(false)
  }

  return (
    <>
      {failure ? <FormAlert message={failure} /> : null}
      <Button type="button" className="w-fit" disabled={busy} onClick={() => void reopen()}>
        {busy ? "Открываем…" : "Открыть заявку снова"}
      </Button>
    </>
  )
}

/** "Снять с биржи" for an administrator, with a reason for the author (ADR 0047). */
function RemoveButton({ tender }: { tender: Tender }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button type="button" variant="destructive" size="sm" className="w-fit" onClick={() => setOpen(true)}>
        Снять с биржи
      </Button>
      <ReasonDialog
        open={open}
        title="Снять заявку с биржи"
        description="Новых откликов не будет, фото удалятся. Причину автор получит письмом, она останется в журнале действий."
        confirmLabel="Снять"
        onConfirm={async (reason) => {
          await expectOk(api.POST("/v1/admin/tenders/{id}/remove", { params: { path: { id: tender.id } }, body: { reason } }))
          await Promise.all([refreshTenders(), refreshAdmin()])
        }}
        onClose={() => setOpen(false)}
      />
    </>
  )
}

/** Where the page leads back: the list the person came from; an administrator without a showcase comes from the complaints. */
function backOf(tender: Tender, isCreator: boolean): { href: string; label: string } {
  if (tender.mine) return { href: tendersHref("MINE"), label: "← Мои заявки" }
  if (tender.myBid) return { href: tendersHref("ANSWERED"), label: "← Мои отклики" }
  return isCreator ? { href: tendersHref("BOARD"), label: "← Все заявки" } : { href: "/admin/complaints", label: "← Жалобы" }
}

function Card({ id }: { id: string }) {
  const { account, isCreator, isAdmin } = useSession()
  const { data: tender, error, mutate } = useTender(id)
  const timeZone = useTimeZone()
  useSeenNotices(`tender-${id}`)
  if (error?.status === 404 || error?.status === 400) {
    return <NotForYou message="Заявка не найдена или уже закрыта." path={`${TENDERS_PATH}/${id}`} />
  }
  // A reading that failed on the return to the tab leaves the page as it was: the master may be writing an answer.
  if (error && !tender) return <LoadFailure message={errorTextOf(error)} onRetry={() => mutate()} />
  if (!tender || account === null) return <p className="text-sm text-muted-foreground">Загружаем…</p>

  const outcome = outcomeText(tender)
  const back = backOf(tender, isCreator)
  const removable = isAdmin && tender.state !== "CHOSEN" && tender.state !== "REMOVED"
  return (
    <section className="flex flex-col gap-5">
      <Link href={back.href} className="touch-area w-fit text-sm text-muted-foreground underline-offset-4 hover:underline">
        {back.label}
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="min-w-0 text-2xl font-semibold">{titleOf(tender)}</h2>
        <TenderStateBadge state={tender.state} />
      </div>
      {outcome && tender.state !== "OPEN" ? <p className="font-medium">{outcome}</p> : null}
      {tender.canReopen ? <ReopenButton tender={tender} /> : null}
      {tender.orderId ? (
        <Button asChild className="w-fit" variant={tender.canReopen ? "outline" : "default"}>
          <Link href={`/cabinet/orders/${tender.orderId}`}>Открыть заказ</Link>
        </Button>
      ) : null}
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        {factsOf(tender, timeZone).map(([name, value]) => (
          <div key={name} className="contents">
            <dt className="text-muted-foreground">{name}</dt>
            <dd className="min-w-0">{value}</dd>
          </div>
        ))}
      </dl>
      {tender.text ? <p className="max-w-2xl whitespace-pre-wrap">{tender.text}</p> : null}
      <PhotoTiles photos={tender.photos} label="Фото к заявке" title={tender.title} sizes="(min-width: 640px) 130px, 33vw" className="max-w-2xl grid-cols-3 sm:grid-cols-5" />
      {tender.mine && tender.state === "OPEN" ? <CloseButton tender={tender} /> : null}
      {tender.mine ? <BidList tender={tender} /> : null}
      {!tender.mine && isCreator ? <BidPanel key={tender.myBid?.id ?? "none"} tender={tender} /> : null}
      {!tender.mine && !isAdmin && tender.state !== "REMOVED" ? <ComplaintButton targetKind="TENDER" targetId={tender.id} /> : null}
      {!tender.mine && removable ? <RemoveButton tender={tender} /> : null}
    </section>
  )
}

/**
 * One request of the board (ADR 0047). The author sees the answers and chooses one or closes it; a master answers, changes the answer or
 * takes it back, and may complain; an administrator takes it down.
 */
export function TenderCard({ id }: { id: string }) {
  return (
    <TendersGate>
      <Card id={id} />
    </TendersGate>
  )
}
