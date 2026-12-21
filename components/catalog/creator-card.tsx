import type { ReactNode } from "react"
import Link from "next/link"
import { Briefcase, Clock, MapPin } from "lucide-react"
import { RatingCompact } from "@/components/catalog/rating-stars"
import { VerifiedBadge } from "@/components/catalog/verified-badge"
import { EggImage } from "@/components/egg-image"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { initialsOf } from "@/lib/auth/initials"
import type { CreatorSummary } from "@/lib/catalog"
import { experienceText, worksCountText } from "@/lib/format"

const MAX_TAGS = 4
/** The first works the API gives with the card (ADR 0036); a row of four squares fits a phone. */
const MAX_PREVIEWS = 4

interface CreatorCardProps {
  creator: CreatorSummary
  /** What stands next to the button to the showcase (the button to write); the list passes it, since it needs the session. */
  action?: ReactNode
}

/**
 * A showcase in a list, as in the first prototype: a large avatar, the name, the category and the city, the tags, the buttons, and under
 * the text a row of the first works (ADR 0036), so the card shows what the master makes. The card takes its layout from its own width,
 * not the screen's: a wide card (one on a row) has the avatar on the left and the buttons on the right, a narrow one (a phone, two on a
 * row of a tablet) is one column with the buttons at the bottom. What the API did not send (city, avatar, tags, works) is not shown.
 */
export function CreatorCard({ creator, action }: CreatorCardProps) {
  const href = `/creators/${creator.id}`
  return (
    <article className="group @container h-full rounded-2xl border border-border bg-card p-4 transition-all hover:shadow-lg sm:p-6">
      <div className="flex h-full flex-col gap-4 @xl:flex-row @xl:items-start @xl:gap-6">
        <Link href={href} tabIndex={-1} aria-hidden className="shrink-0 self-center @xl:self-start">
          <Avatar className="size-24 shadow-lg ring-4 ring-background transition-transform group-hover:scale-105 @xl:size-28">
            {creator.avatar ? (
              <EggImage image={creator.avatar} alt="" sizes="112px" className="size-full object-cover" />
            ) : (
              <AvatarFallback className="text-2xl font-semibold">{initialsOf(creator.displayName)}</AvatarFallback>
            )}
          </Avatar>
        </Link>
        <div className="flex min-w-0 flex-1 flex-col text-center @xl:text-left">
          <div className="flex flex-col items-center gap-2 @xl:flex-row @xl:items-start @xl:gap-3">
            <h3 className="text-lg font-semibold text-foreground @xl:text-xl">
              <Link href={href} className="transition-colors hover:text-foreground/80">
                {creator.displayName}
              </Link>
            </h3>
            {creator.verified ? <VerifiedBadge /> : null}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{creator.category.name}</p>
          <RatingCompact rating={creator.rating} className="mt-2 justify-center @xl:justify-start" />
          {creator.city ? (
            <p className="mt-2 flex items-center justify-center gap-1 text-sm text-muted-foreground @xl:justify-start">
              <MapPin aria-hidden className="size-4" />
              {creator.city.name}
            </p>
          ) : null}
          {creator.experienceSinceYear !== undefined || creator.worksCount > 0 ? (
            <ul className="mt-3 flex flex-wrap items-center justify-center gap-4 text-sm text-muted-foreground @xl:justify-start">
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
          {creator.tags.length > 0 ? (
            <ul className="mt-3 flex flex-wrap justify-center gap-2 @xl:justify-start">
              {creator.tags.slice(0, MAX_TAGS).map((tag) => (
                <li key={tag}>
                  <Badge variant="outline" className="rounded-full">
                    {tag}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : null}
          {creator.previews.length > 0 ? (
            // The name and «Профиль» already lead to the showcase, so the row is one more way for the mouse and silent for a reader.
            <Link
              href={href}
              tabIndex={-1}
              aria-hidden
              data-testid="creator-previews"
              className="mx-auto mt-4 grid w-full max-w-md grid-cols-4 gap-2 @xl:mx-0"
            >
              {creator.previews.slice(0, MAX_PREVIEWS).map((work) => (
                <span key={work.id} className="aspect-square overflow-hidden rounded-lg bg-muted">
                  <EggImage
                    image={work.image}
                    alt=""
                    sizes="(min-width: 640px) 112px, 25vw"
                    className="size-full object-cover transition-transform duration-300 hover:scale-105"
                  />
                </span>
              ))}
            </Link>
          ) : null}
        </div>
        <div className="mt-auto flex flex-col gap-2 @xl:mt-0 @xl:shrink-0">
          <Button asChild className="w-full @xl:w-auto">
            <Link href={href}>Профиль</Link>
          </Button>
          {action}
        </div>
      </div>
    </article>
  )
}
