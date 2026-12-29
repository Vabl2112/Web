import Link from "@/components/link"
import { CheckCircle2 } from "lucide-react"
import { CityLink } from "@/components/city-link"
import { NoPhoto } from "@/components/catalog/no-photo"
import { SubscribeButton } from "@/components/catalog/subscribe-button"
import { EggImage } from "@/components/egg-image"
import { initialsOf } from "@/lib/auth/initials"
import { type CreatorSummary, type ListingSummary, catalogHref } from "@/lib/catalog"
import { formatListingPrice } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { ViewSource } from "@/lib/views"

function CreatorAvatar({ creator, size }: { creator: CreatorSummary; size: "sm" | "lg" }) {
  const box = size === "lg" ? "size-16" : "size-10"
  return creator.avatar ? (
    <EggImage image={creator.avatar} alt="" sizes={size === "lg" ? "64px" : "40px"} className={cn(box, "shrink-0 rounded-full object-cover ring-1 ring-border")} />
  ) : (
    <span aria-hidden className={cn(box, "flex shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold text-muted-foreground")}>
      {initialsOf(creator.displayName)}
    </span>
  )
}

function RailHeader({ title, href, more }: { title: string; href: string; more: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h2 className="text-sm font-semibold">{title}</h2>
      <CityLink href={href} className="touch-area text-xs font-medium text-amber-700 hover:underline dark:text-amber-400">
        {more}
      </CityLink>
    </div>
  )
}

/** What a rail outside the feed says on top: its title (also its name for a screen reader) and the link to all of its kind. */
export interface RailHead {
  title: string
  href: string
  more: string
  /** Where a card of the rail leads from, for the counters (ADR 0032): a suggestion says `SIMILAR`; the page decides when not given. */
  source?: ViewSource
}

interface CreatorsRailProps {
  creators: CreatorSummary[]
  cityId?: string
  className?: string
  /** The top of a rail outside the feed, such as «Похожие мастера»; the feed's own when not given. */
  head?: RailHead
  /**
   * The buttons to follow. The feed offers only masters one does not follow, so its buttons need not ask; elsewhere a master may be
   * followed already, and a question per card is too much for a rail, so it shows none; `ask` is for the few of an empty feed.
   */
  subscribe?: boolean | "ask"
}

/** The rail of masters in the stream: a row of showcases to follow, swiped sideways, as the recommended masters of the first web. */
export function CreatorsRail({ creators, cityId, className, head, subscribe = true }: CreatorsRailProps) {
  const top = head ?? { title: "Подпишитесь на мастеров", href: catalogHref("/creators", { cityId }), more: "Все мастера" }
  return (
    <section
      aria-label={head?.title ?? "Мастера для подписки"}
      data-view-source={head?.source}
      className={cn("flex flex-col gap-3 rounded-xl border border-border bg-muted/30 p-4", className)}
    >
      <RailHeader title={top.title} href={top.href} more={top.more} />
      <ul className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-1">
        {creators.map((creator) => (
          <li key={creator.id} className="flex w-32 shrink-0 snap-start flex-col items-center gap-2 rounded-lg bg-card p-3 text-center ring-1 ring-border">
            <Link href={`/creators/${creator.id}`} className="flex flex-col items-center gap-2">
              <CreatorAvatar creator={creator} size="lg" />
              <span className="line-clamp-2 text-xs font-medium">{creator.displayName}</span>
            </Link>
            <span className="line-clamp-1 text-[11px] text-muted-foreground">{creator.city?.name ?? creator.category.name}</span>
            {subscribe ? <SubscribeButton creatorId={creator.id} initialCount={0} initialSubscribed={false} compact /> : null}
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * The rail of masters in the right column on a computer: the same showcases as a list. The column is narrow, so the button stands under
 * the name and the name has the whole width and two lines, rather than end in "…" after the first word (names of studios often begin
 * alike).
 */
export function CreatorsColumn({ creators, cityId }: { creators: CreatorSummary[]; cityId?: string }) {
  return (
    <section aria-label="Мастера для подписки" className="flex flex-col gap-3">
      <RailHeader title="Подпишитесь на мастеров" href={catalogHref("/creators", { cityId })} more="Все" />
      <ul className="flex flex-col gap-3">
        {creators.map((creator) => (
          <li key={creator.id} className="flex items-start gap-3">
            <Link href={`/creators/${creator.id}`} tabIndex={-1} aria-hidden className="shrink-0">
              <CreatorAvatar creator={creator} size="sm" />
            </Link>
            <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
              <Link href={`/creators/${creator.id}`} className="flex min-w-0 flex-col hover:underline">
                <span className="line-clamp-2 text-sm leading-snug font-medium">{creator.displayName}</span>
                <span className="truncate text-xs text-muted-foreground">{creator.city?.name ?? creator.category.name}</span>
              </Link>
              <SubscribeButton creatorId={creator.id} initialCount={0} initialSubscribed={false} compact />
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * The rail of services and goods: cards with the photo, the title, the price and the master, swiped sideways. Outside the feed [head]
 * names it, such as «Ещё у мастера» or «Похожие».
 */
export function ListingsRail({ listings, cityId, head }: { listings: ListingSummary[]; cityId?: string; head?: RailHead }) {
  const top = head ?? { title: "Услуги и товары", href: catalogHref("/listings", { cityId }), more: "Смотреть все" }
  return (
    <section aria-label={top.title} data-view-source={head?.source} className="flex flex-col gap-3 rounded-xl border border-border bg-muted/30 p-4">
      <RailHeader title={top.title} href={top.href} more={top.more} />
      <ul className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-1">
        {listings.map((listing) => (
          <li key={listing.id} className="w-40 shrink-0 snap-start">
            <Link href={`/listings/${listing.id}`} className="flex h-full flex-col overflow-hidden rounded-lg bg-card ring-1 ring-border hover:ring-amber-500/40">
              {listing.photo ? (
                <EggImage image={listing.photo} alt="" sizes="160px" className="aspect-[5/4] w-full bg-muted object-cover" />
              ) : (
                <NoPhoto type={listing.type} className="aspect-[5/4] w-full" iconClassName="size-8" />
              )}
              <span className="flex flex-col gap-0.5 p-2">
                <span className="line-clamp-2 text-xs font-medium">{listing.title}</span>
                <span className="text-xs font-semibold">{formatListingPrice(listing)}</span>
                <span className="truncate text-[11px] text-muted-foreground">{listing.creator.displayName}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Where the posts of the subscriptions end; recommendations follow. */
export function CaughtUp() {
  return (
    <div className="flex flex-col items-center gap-1 border-y border-border py-6 text-center">
      <CheckCircle2 aria-hidden className="size-8 text-amber-500" />
      <p className="font-semibold">Вы всё посмотрели</p>
      <p className="text-sm text-muted-foreground">Новых постов ваших подписок больше нет. Дальше — рекомендации.</p>
    </div>
  )
}
