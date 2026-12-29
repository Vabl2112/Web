import type { ReactNode } from "react"
import { Briefcase, Clock, MapPin } from "lucide-react"
import { ClampedText } from "@/components/clamped-text"
import { PauseNote } from "@/components/catalog/pause-note"
import { RatingLine } from "@/components/catalog/rating-stars"
import { VerifiedBadge } from "@/components/catalog/verified-badge"
import { CityLink } from "@/components/city-link"
import { EggImage } from "@/components/egg-image"
import { initialsOf } from "@/lib/auth/initials"
import { catalogHref, type CreatorProfile, placeOf } from "@/lib/catalog"
import { experienceText, worksCountText } from "@/lib/format"

interface CreatorProfileHeaderProps {
  creator: CreatorProfile
  /** The page of the masters of the same category; by default the address that works for a hidden category too. */
  categoryHref?: string
  /** What goes under the text, in practice the button "Написать". */
  children?: ReactNode
}

/**
 * The top of a showcase: a large round picture, the name and the text on the left, the place and the tags on the right. A tag is a link
 * to the masters with the same word (the search of the catalog looks in the tags), drawn light so that it does not outweigh "Написать".
 * A value that is absent (bio, city, avatar, tags) leaves no empty heading or hole behind it (AC-05).
 *
 * On a phone the picture is small and stands beside the name with the city, the text is three lines, the tags are one line to swipe, and
 * the buttons take one row (the two that are only icons stand in the corner, beside the name), so the works start on the first screen (ADR 0061). From `sm` the picture is large and the text is its column; from `lg` the place and
 * the tags are a third column.
 */
export function CreatorProfileHeader({
  creator,
  categoryHref = catalogHref("/creators", { category: { id: creator.category.id } }),
  children,
}: CreatorProfileHeaderProps) {
  const place = placeOf(creator)
  return (
    <header className="relative grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-3 pb-4 sm:items-start sm:gap-y-4 sm:pb-6 sm:gap-x-6 lg:grid-cols-[auto_minmax(0,1fr)_fit-content(20rem)] lg:gap-x-8">
      {creator.avatar ? (
        <EggImage
          image={creator.avatar}
          alt=""
          sizes="176px"
          className="size-16 shrink-0 rounded-full object-cover shadow-lg ring-4 ring-background sm:row-span-3 sm:size-36 lg:size-44"
        />
      ) : (
        <span
          aria-hidden
          className="flex size-16 shrink-0 items-center justify-center rounded-full bg-muted text-2xl font-semibold text-muted-foreground shadow-lg ring-4 ring-background sm:row-span-3 sm:size-36 sm:text-5xl lg:size-44"
        >
          {initialsOf(creator.displayName)}
        </span>
      )}
      <div className="min-w-0 max-sm:pr-11">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="min-w-0 text-xl font-bold text-balance wrap-anywhere sm:text-3xl">{creator.displayName}</h1>
          {creator.verified ? <VerifiedBadge /> : null}
        </div>
        <RatingLine rating={creator.rating} />
        <p className="mt-1 text-muted-foreground max-sm:text-sm">
          <CityLink href={categoryHref} className="touch-area inline-block underline-offset-4 hover:underline">
            {creator.category.name}
          </CityLink>
          {place ? <span className="sm:hidden"> · {place}</span> : null}
        </p>
      </div>
      <div className="col-span-2 flex min-w-0 flex-col gap-3 sm:col-span-1 sm:col-start-2 sm:gap-4">
        {creator.experienceSinceYear !== undefined || creator.worksCount > 0 ? (
          <ul className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
            {creator.experienceSinceYear !== undefined ? (
              <li className="flex items-center gap-1">
                <Clock aria-hidden className="size-4" />
                {experienceText(creator.experienceSinceYear)}
              </li>
            ) : null}
            {creator.worksCount > 0 ? (
              <li className="flex items-center gap-1">
                <Briefcase aria-hidden className="size-4" />
                {worksCountText(creator.worksCount)}
              </li>
            ) : null}
          </ul>
        ) : null}
        {creator.bio ? <ClampedText text={creator.bio} className="max-w-lg whitespace-pre-line wrap-anywhere text-muted-foreground" /> : null}
        {creator.ordersPausedUntil ? <PauseNote until={creator.ordersPausedUntil} /> : null}
      </div>
      {/* On a computer the buttons go under the tags too: beside them they took three rows (ADR 0078). */}
      {children ? <div className="col-span-2 flex min-w-0 flex-col gap-3 sm:col-span-1 sm:col-start-2 sm:gap-4 lg:col-span-2">{children}</div> : null}
      {place || creator.tags.length > 0 ? (
        <div className="col-span-2 flex min-w-0 flex-col items-start gap-4 sm:col-span-1 sm:col-start-2 lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:items-end">
          {place ? (
            <p className="flex items-center gap-1.5 font-medium max-sm:hidden">
              <MapPin aria-hidden className="size-5" />
              {creator.city ? creator.city.name : "Работает по всей стране"}
            </p>
          ) : null}
          {creator.tags.length > 0 ? (
            <ul className="flex gap-2 max-sm:w-full max-sm:overflow-x-auto max-sm:[scrollbar-width:none] sm:flex-wrap lg:justify-end max-sm:[&::-webkit-scrollbar]:hidden">
              {creator.tags.map((tag) => (
                <li key={tag} className="max-sm:shrink-0">
                  <CityLink
                    href={catalogHref("/creators", { q: tag })}
                    className="inline-flex rounded-full border border-border px-3 py-1 text-sm pointer-coarse:py-2 transition-colors max-sm:whitespace-nowrap sm:wrap-anywhere hover:border-foreground hover:bg-muted"
                  >
                    {tag}
                  </CityLink>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </header>
  )
}
