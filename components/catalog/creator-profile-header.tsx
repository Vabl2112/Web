import type { ReactNode } from "react"
import Link from "next/link"
import { Briefcase, Clock, MapPin } from "lucide-react"
import { RatingLine } from "@/components/catalog/rating-stars"
import { VerifiedBadge } from "@/components/catalog/verified-badge"
import { EggImage } from "@/components/egg-image"
import { initialsOf } from "@/lib/auth/initials"
import { catalogHref, type CreatorProfile } from "@/lib/catalog"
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
 * On a phone the picture is small and stands beside the name, and the rest runs under both, so the works start on the first screen
 * instead of below a picture as wide as half of it. From `sm` the picture is large and the text is its column; from `lg` the place and
 * the tags are a third column.
 */
export function CreatorProfileHeader({
  creator,
  categoryHref = catalogHref("/creators", { category: { id: creator.category.id } }),
  children,
}: CreatorProfileHeaderProps) {
  return (
    <header className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-4 pb-6 sm:items-start sm:gap-x-6 lg:grid-cols-[auto_minmax(0,1fr)_fit-content(20rem)] lg:gap-x-8">
      {creator.avatar ? (
        <EggImage
          image={creator.avatar}
          alt=""
          sizes="176px"
          className="size-20 shrink-0 rounded-full object-cover shadow-lg ring-4 ring-background sm:row-span-2 sm:size-36 lg:size-44"
        />
      ) : (
        <span
          aria-hidden
          className="flex size-20 shrink-0 items-center justify-center rounded-full bg-muted text-3xl font-semibold text-muted-foreground shadow-lg ring-4 ring-background sm:row-span-2 sm:size-36 sm:text-5xl lg:size-44"
        >
          {initialsOf(creator.displayName)}
        </span>
      )}
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="min-w-0 text-xl font-bold text-balance wrap-anywhere sm:text-3xl">{creator.displayName}</h1>
          {creator.verified ? <VerifiedBadge /> : null}
        </div>
        <RatingLine rating={creator.rating} />
        <Link
          href={categoryHref}
          className="mt-1 inline-block text-muted-foreground underline-offset-4 hover:underline"
        >
          {creator.category.name}
        </Link>
      </div>
      <div className="col-span-2 flex min-w-0 flex-col gap-4 sm:col-span-1 sm:col-start-2">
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
        {creator.bio ? <p className="max-w-lg whitespace-pre-line wrap-anywhere text-muted-foreground">{creator.bio}</p> : null}
        {children}
      </div>
      {creator.city || creator.tags.length > 0 ? (
        <div className="col-span-2 flex flex-col items-start gap-4 sm:col-span-1 sm:col-start-2 lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:items-end">
          {creator.city ? (
            <p className="flex items-center gap-1.5 font-medium">
              <MapPin aria-hidden className="size-5" />
              {creator.city.name}
            </p>
          ) : null}
          {creator.tags.length > 0 ? (
            <ul className="flex flex-wrap gap-2 lg:justify-end">
              {creator.tags.map((tag) => (
                <li key={tag}>
                  <Link
                    href={catalogHref("/creators", { q: tag })}
                    className="inline-flex rounded-full border border-border px-3 wrap-anywhere py-1 text-sm transition-colors hover:border-foreground hover:bg-muted"
                  >
                    {tag}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </header>
  )
}
