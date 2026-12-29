"use client"

import { useState } from "react"
import Link from "@/components/link"
import { useRouter } from "next/navigation"
import { FormAlert } from "@/components/auth/form-alert"
import { EmptyState, MoreButton } from "@/components/catalog/more-button"
import { RatingCompact } from "@/components/catalog/rating-stars"
import { VerifiedBadge } from "@/components/catalog/verified-badge"
import { EggImage } from "@/components/egg-image"
import { LoadFailure } from "@/components/load-failure"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { ApiError, errorTextOf } from "@/lib/api/errors"
import { initialsOf } from "@/lib/auth/initials"
import { type CreatorSummary, placeOf } from "@/lib/catalog"
import { refreshInbox } from "@/lib/messaging-hooks"
import { formatOrderMoment, hasPassed } from "@/lib/orders"
import { refreshOrders } from "@/lib/orders-hooks"
import { type Bid, type Tender, bidTermsOf, tenderErrorText } from "@/lib/tenders"
import { refreshTenders, useTenderBids } from "@/lib/tenders-hooks"
import { useTimeZone } from "@/lib/use-time-zone"

/** The first works on the card of an answer: enough to see the hand of the master. */
const MAX_PREVIEWS = 4

/** The master of an answer: the avatar, the name with the way to the showcase, the stars and the first works. */
function Master({ creator }: { creator: CreatorSummary }) {
  const href = `/creators/${creator.id}`
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Avatar className="size-12">
          {creator.avatar ? <EggImage image={creator.avatar} alt="" sizes="48px" className="size-full object-cover" /> : <AvatarFallback>{initialsOf(creator.displayName)}</AvatarFallback>}
        </Avatar>
        <div className="flex min-w-0 flex-col">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-semibold">
              <Link href={href} target="_blank" className="underline-offset-4 hover:underline">
                {creator.displayName}
              </Link>
            </h4>
            {creator.verified ? <VerifiedBadge /> : null}
          </div>
          <p className="text-sm text-muted-foreground">
            {creator.category.name}
            {placeOf(creator) ? ` · ${placeOf(creator)}` : ""}
          </p>
          <RatingCompact rating={creator.rating} className="text-sm" />
        </div>
      </div>
      {creator.previews.length > 0 ? (
        <ul aria-label="Работы мастера" className="grid max-w-sm grid-cols-4 gap-2">
          {creator.previews.slice(0, MAX_PREVIEWS).map((work) => (
            <li key={work.id}>
              <EggImage image={work.image} alt="" sizes="96px" className="aspect-square w-full rounded-md object-cover" />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

function BidItem({ bid, onChoose }: { bid: Bid; onChoose?(): void }) {
  const timeZone = useTimeZone()
  return (
    <article className="flex flex-col gap-3 rounded-lg border border-border p-4">
      {bid.creator ? <Master creator={bid.creator} /> : <p className="text-sm text-muted-foreground">Витрина мастера сейчас скрыта, выбрать этот отклик нельзя.</p>}
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-lg font-semibold">{bidTermsOf(bid).join(", ")}</p>
        {bid.chosen ? <Badge>Выбран</Badge> : null}
        {onChoose && hasPassed(bid.dueDate) ? <Badge variant="destructive">Срок прошёл</Badge> : null}
      </div>
      <p className="text-sm whitespace-pre-wrap">{bid.text}</p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <time dateTime={bid.createdAt} className="text-sm text-muted-foreground">
          {formatOrderMoment(bid.createdAt, timeZone)}
        </time>
        {onChoose && bid.creator ? (
          <Button type="button" onClick={onChoose}>
            Выбрать
          </Button>
        ) : null}
      </div>
    </article>
  )
}

/** "Выбрать этого мастера?" with the terms once more: the choice makes an order and closes the request. */
function ChooseDialog({ tender, bid, onClose, onFailure }: { tender: Tender; bid: Bid; onClose(): void; onFailure(text: string): void }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  const choose = async () => {
    setBusy(true)
    try {
      const chosen = await unwrap(api.POST("/v1/tenders/{id}/choose", { params: { path: { id: tender.id } }, body: { bidId: bid.id } }))
      await Promise.all([refreshTenders(), refreshOrders(), refreshInbox()])
      onClose()
      if (chosen.orderId) router.push(`/cabinet/orders/${chosen.orderId}`)
    } catch (error) {
      // The answer or the request is not what it was on the screen: the page reads both again and says why nothing was chosen.
      onFailure(tenderErrorText(error))
      onClose()
      if (error instanceof ApiError && error.status === 409) await refreshTenders()
    }
  }

  return (
    <Dialog open onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Выбрать этого мастера?</DialogTitle>
          <DialogDescription>
            {bid.creator?.displayName}: {bidTermsOf(bid).join(", ")}. Получится заказ на этих условиях, мастер узнает о нём сразу. Заявка закроется: выбрать
            другой отклик можно будет, только если заказ отменится.
          </DialogDescription>
        </DialogHeader>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>
            Отмена
          </Button>
          <Button type="button" disabled={busy} onClick={() => void choose()}>
            {busy ? "Выбираем…" : "Выбрать"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** The answers of the masters for the author of the request (ADR 0047): nobody else has this list. */
export function BidList({ tender }: { tender: Tender }) {
  const { items, error, isLoading, hasMore, loadingMore, loadMore, reread } = useTenderBids(tender.id)
  const [choosing, setChoosing] = useState<Bid | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const open = tender.state === "OPEN"
  return (
    <section aria-label="Отклики мастеров" className="flex flex-col gap-4">
      <h3 className="text-lg font-semibold">Отклики мастеров</h3>
      {failure ? <FormAlert message={failure} /> : null}
      {error ? <LoadFailure message={errorTextOf(error)} onRetry={() => reread()} /> : null}
      {isLoading ? <p className="text-sm text-muted-foreground">Загружаем…</p> : null}
      {!isLoading && !error && items.length === 0 ? (
        <EmptyState>{open ? "Откликов пока нет. Когда мастера ответят, мы пришлём письмо." : "На эту заявку никто не откликнулся."}</EmptyState>
      ) : null}
      <ul className="flex flex-col gap-4">
        {items.map((bid) => (
          <li key={bid.id}>
            <BidItem
              bid={bid}
              onChoose={
                open
                  ? () => {
                      setFailure(null)
                      setChoosing(bid)
                    }
                  : undefined
              }
            />
          </li>
        ))}
      </ul>
      <MoreButton hasMore={hasMore} loading={loadingMore} failure={null} onMore={() => void loadMore()} />
      {choosing ? <ChooseDialog tender={tender} bid={choosing} onClose={() => setChoosing(null)} onFailure={setFailure} /> : null}
    </section>
  )
}
