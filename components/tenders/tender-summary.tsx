import Link from "@/components/link"
import { EggImage } from "@/components/egg-image"
import { Badge } from "@/components/ui/badge"
import { formatAverage } from "@/lib/format"
import { formatOrderMoment } from "@/lib/orders"
import { type Tender, type TenderState, TENDERS_PATH, TENDER_STATE_LABELS, bidCountText, outcomeText, tenderTermsOf, titleOf } from "@/lib/tenders"
import { useTimeZone } from "@/lib/use-time-zone"

const VARIANTS = {
  OPEN: "outline",
  CHOSEN: "default",
  CLOSED: "secondary",
  EXPIRED: "secondary",
  REMOVED: "destructive",
} as const satisfies Record<TenderState, string>

export function TenderStateBadge({ state }: { state: TenderState }) {
  return <Badge variant={VARIANTS[state]}>{TENDER_STATE_LABELS[state]}</Badge>
}

/** Who asks, for a master: the name and the stars the buyer has from masters (ADR 0029). */
export function buyerText({ buyer }: Pick<Tender, "buyer">): string {
  if (buyer.deleted || !buyer.name) return "Аккаунт удалён"
  return buyer.rating ? `${buyer.name}, оценка ${formatAverage(buyer.rating.average)}` : buyer.name
}

/** A request in a list: what is asked for, the terms, the first photo, how many have answered and how it stands for the person. */
export function TenderSummary({ tender }: { tender: Tender }) {
  const timeZone = useTimeZone()
  const outcome = outcomeText(tender)
  const [photo] = tender.photos
  return (
    <article className="flex gap-4 rounded-lg border border-border p-4">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {tender.mine || tender.state !== "OPEN" ? <TenderStateBadge state={tender.state} /> : null}
          <h3 className="min-w-0 font-semibold break-words">
            <Link href={`${TENDERS_PATH}/${tender.id}`} className="touch-area inline-block underline-offset-4 hover:underline">
              {titleOf(tender)}
            </Link>
          </h3>
        </div>
        <p className="text-sm text-muted-foreground">{tenderTermsOf(tender).join(" · ")}</p>
        {tender.text ? <p className="line-clamp-3 text-sm break-words whitespace-pre-wrap">{tender.text}</p> : null}
        {outcome ? <p className="text-sm font-medium break-words">{outcome}</p> : null}
        <p className="text-sm text-muted-foreground">
          {tender.mine ? null : `${buyerText(tender)} · `}
          {bidCountText(tender.bidCount)} · <time dateTime={tender.reopenedAt ?? tender.createdAt}>{formatOrderMoment(tender.reopenedAt ?? tender.createdAt, timeZone)}</time>
        </p>
      </div>
      {photo ? <EggImage image={photo} alt="" sizes="112px" className="size-20 shrink-0 rounded-lg object-cover sm:size-28" /> : null}
    </article>
  )
}
