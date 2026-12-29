import type { ReactNode } from "react"
import Link from "@/components/link"
import { BadgeCheck, MapPin, Truck } from "lucide-react"
import { NoPhoto } from "@/components/catalog/no-photo"
import { RatingCompact } from "@/components/catalog/rating-stars"
import { EggImage } from "@/components/egg-image"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { initialsOf } from "@/lib/auth/initials"
import { LISTING_TYPE_LABELS, type ListingSummary } from "@/lib/catalog"
import { formatListingPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

interface ListingCardProps {
  listing: ListingSummary
  /** The maker (an avatar and the name, a link to the showcase); off where the list is the showcase of that maker. */
  showMaker?: boolean
  /** The button "Написать мастеру"; the list passes it, since it needs the session. */
  action?: ReactNode
  /** `list` is the row of the list view of the first web; the grid card otherwise. */
  view?: "grid" | "list"
  /** The card starts the page: its photo loads at once. */
  first?: boolean
}

function placeOf(listing: ListingSummary): string {
  return [listing.city?.name, listing.deliveryAvailable ? "доставка" : null].filter(Boolean).join(" · ")
}

function Photo({ listing, sizes, first, className }: { listing: ListingSummary; sizes: string; first?: boolean; className?: string }) {
  return (
    <div className={cn("relative aspect-square shrink-0 overflow-hidden bg-muted", className)}>
      <Link href={`/listings/${listing.id}`} tabIndex={-1} aria-hidden className="flex size-full items-center justify-center">
        {listing.photo ? (
          <EggImage image={listing.photo} alt="" sizes={sizes} priority={first} className="size-full object-cover transition-transform duration-300 group-hover:scale-105" />
        ) : (
          <NoPhoto type={listing.type} className="size-full" />
        )}
      </Link>
      <Badge variant="secondary" className="pointer-events-none absolute top-3 left-3">
        {LISTING_TYPE_LABELS[listing.type]}
      </Badge>
    </div>
  )
}

/**
 * The text inside the link is cut to two lines, not the heading around it: the hidden rest of a long title would lie over the button below.
 * The link keeps the height of a fingertip when the title is one short word (ADR 0078).
 */
function Title({ listing, className }: { listing: ListingSummary; className?: string }) {
  return (
    <h3 className={cn("leading-snug font-semibold text-foreground", className)}>
      <Link href={`/listings/${listing.id}`} className="touch-area block transition-colors hover:text-foreground/80">
        <span className="line-clamp-2">{listing.title}</span>
      </Link>
    </h3>
  )
}

/**
 * The rating of the maker, as the first web put it under the title (one amber star, the average and the count), and the mark "Проверен";
 * nothing while the maker has neither.
 */
function MakerFacts({ listing }: { listing: ListingSummary }) {
  if (!listing.creatorRating && !listing.creatorVerified) return null
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <RatingCompact rating={listing.creatorRating} />
      {listing.creatorVerified ? (
        <span className="flex items-center gap-1 text-green-700 dark:text-green-400">
          <BadgeCheck aria-hidden className="size-4" />
          Проверен
        </span>
      ) : null}
    </div>
  )
}

/** The category (and the subcategory) and where the listing is: the city, the delivery, a ready product out of stock. */
function Details({ listing }: { listing: ListingSummary }) {
  const place = placeOf(listing)
  const PlaceIcon = listing.city ? MapPin : Truck
  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
      <span>{listing.subcategory ? `${listing.category.name} · ${listing.subcategory.name}` : listing.category.name}</span>
      {listing.inStock === false ? <span className="text-amber-700 dark:text-amber-400">Нет в наличии</span> : null}
      {place ? (
        <span className="flex items-center gap-1">
          <PlaceIcon aria-hidden className="size-3.5" />
          {place}
        </span>
      ) : null}
    </p>
  )
}

function Price({ listing }: { listing: ListingSummary }) {
  // Two cards stand side by side on a phone: the words «По договорённости» are wider than a price and get a smaller size there.
  const words = listing.priceFromMinor === undefined
  return <p className={cn("font-bold text-foreground", words ? "text-[15px] sm:text-xl" : "text-xl")}>{formatListingPrice(listing)}</p>
}

function Maker({ listing, className }: { listing: ListingSummary; className?: string }) {
  return (
    <Link href={`/creators/${listing.creator.id}`} className={cn("touch-area flex items-center gap-2 transition-opacity hover:opacity-80", className)}>
      <Avatar className="size-6">
        {listing.creator.avatar ? (
          <EggImage image={listing.creator.avatar} alt="" sizes="24px" className="size-full object-cover" />
        ) : (
          <AvatarFallback className="text-[11px]">{initialsOf(listing.creator.displayName)}</AvatarFallback>
        )}
      </Avatar>
      <span className="min-w-0 truncate text-sm text-muted-foreground">{listing.creator.displayName}</span>
    </Link>
  )
}

/** The row of the list view of the first web: the photo on the left, the text in the middle, the price and the button at the bottom. */
function ListingRow({ listing, showMaker = true, action, first }: ListingCardProps) {
  return (
    <article className="group flex gap-4 overflow-hidden rounded-2xl border border-border bg-card p-4 transition-all hover:border-foreground/20 hover:shadow-lg sm:gap-6">
      <Photo listing={listing} first={first} sizes="160px" className="w-28 rounded-xl sm:w-40" />
      <div className="flex min-w-0 flex-1 flex-col">
        <Title listing={listing} />
        <MakerFacts listing={listing} />
        <Details listing={listing} />
        {showMaker ? <Maker listing={listing} className="mt-2" /> : null}
        <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-3">
          <Price listing={listing} />
          {action}
        </div>
      </div>
    </article>
  )
}

/**
 * A listing as the product card of the first web: the square photo with the type on it (where the first web put its discount), the title,
 * the category and the place, the price, the maker and the button to write. Services are cards like the rest, so the grid stays even;
 * a listing with no photo shows the sign of its type.
 */
export function ListingCard(props: ListingCardProps) {
  const { listing, showMaker = true, action, view = "grid", first } = props
  if (view === "list") return <ListingRow {...props} />
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all hover:border-foreground/20 hover:shadow-lg">
      <Photo listing={listing} first={first} sizes="(min-width: 1280px) 300px, (min-width: 1024px) 25vw, 50vw" />
      <div className="flex flex-1 flex-col p-4">
        <Title listing={listing} className="min-h-[2.75rem]" />
        <MakerFacts listing={listing} />
        <Details listing={listing} />
        <div className="mt-3">
          <Price listing={listing} />
        </div>
        {showMaker ? <Maker listing={listing} className="mt-3" /> : null}
        {action ? <div className="mt-4 flex flex-1 items-end [&>*]:w-full">{action}</div> : null}
      </div>
    </article>
  )
}
