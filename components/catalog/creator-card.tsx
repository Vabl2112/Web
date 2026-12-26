import type { ReactNode } from "react"
import Link from "@/components/link"
import { Briefcase, Clock } from "lucide-react"
import { PauseNote } from "@/components/catalog/pause-note"
import { RatingCompact } from "@/components/catalog/rating-stars"
import { VerifiedBadge } from "@/components/catalog/verified-badge"
import { EggImage } from "@/components/egg-image"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { initialsOf } from "@/lib/auth/initials"
import { type CreatorSummary, placeOf } from "@/lib/catalog"
import { experienceText, worksCountText } from "@/lib/format"
import { cn } from "@/lib/utils"

const MAX_TAGS = 4
/** The first works the API gives with the card (ADR 0036): three of them are large enough to see what the master makes. */
const MAX_PREVIEWS = 3
const COLUMNS = ["", "grid-cols-1", "grid-cols-2", "grid-cols-3"]

interface CreatorCardProps {
  creator: CreatorSummary
  /** What stands next to the button to the showcase (the button to write); the list passes it, since it needs the session. */
  action?: ReactNode
}

/**
 * A showcase in a list. A buyer chooses a master by the works, so they have the main place (ADR 0061): on top of a narrow card, the right
 * half of a wide one, in one height however many there are. The avatar is small beside the name. The card takes its layout from its own
 * width, not the screen's. What the API did not send (city, avatar, tags, works) is not shown.
 */
export function CreatorCard({ creator, action }: CreatorCardProps) {
  const href = `/creators/${creator.id}`
  const works = creator.previews.slice(0, MAX_PREVIEWS)
  // The number of works is drawn on the pictures when there are some; the line of facts holds it for a reader only.
  const onPictures = works.length > 0
  const facts = creator.rating !== undefined || creator.experienceSinceYear !== undefined || creator.worksCount > 0
  const seenFacts = creator.rating !== undefined || creator.experienceSinceYear !== undefined || !onPictures
  return (
    <article className="group @container h-full overflow-hidden rounded-2xl border border-border bg-card transition-all hover:shadow-lg">
      <div className="flex h-full flex-col @2xl:flex-row-reverse">
        {onPictures ? (
          // The name and «Профиль» already lead to the showcase, so the row is one more way for the mouse and silent for a reader.
          <Link
            href={href}
            tabIndex={-1}
            aria-hidden
            data-testid="creator-previews"
            className={cn("relative grid h-36 shrink-0 gap-0.5 @2xl:h-auto @2xl:min-h-52 @2xl:w-1/2", COLUMNS[works.length])}
          >
            {works.map((work) => (
              <span key={work.id} className="relative overflow-hidden bg-muted">
                <EggImage
                  image={work.image}
                  alt=""
                  sizes={`(min-width: 1024px) ${Math.round(560 / works.length)}px, (min-width: 768px) ${Math.round(50 / works.length)}vw, ${Math.round(100 / works.length)}vw`}
                  className="absolute inset-0 size-full object-cover transition-transform duration-300 hover:scale-105"
                />
              </span>
            ))}
            <span className="absolute right-2 bottom-2 rounded-full bg-black/60 px-2.5 py-1 text-xs text-white">{worksCountText(creator.worksCount)}</span>
          </Link>
        ) : null}
        <div className="flex min-w-0 flex-1 flex-col gap-2.5 p-3 @2xl:gap-3 @2xl:p-6">
          <div className="flex items-start gap-3">
            <Link href={href} tabIndex={-1} aria-hidden className="shrink-0">
              <Avatar className="size-12 @2xl:size-14">
                {creator.avatar ? (
                  <EggImage image={creator.avatar} alt="" sizes="56px" className="size-full object-cover" />
                ) : (
                  <AvatarFallback className="font-semibold">{initialsOf(creator.displayName)}</AvatarFallback>
                )}
              </Avatar>
            </Link>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <h3 className="min-w-0 leading-snug font-semibold wrap-anywhere text-foreground @2xl:text-lg">
                  <Link href={href} className="touch-area inline-block transition-colors hover:text-foreground/80">
                    {creator.displayName}
                  </Link>
                </h3>
                {creator.verified ? <VerifiedBadge /> : null}
              </div>
              <p className="text-sm text-muted-foreground">{[creator.category.name, placeOf(creator)].filter(Boolean).join(" · ")}</p>
            </div>
          </div>
          {creator.ordersPausedUntil ? <PauseNote until={creator.ordersPausedUntil} /> : null}
          {facts ? (
            <ul className={seenFacts ? "flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground" : "sr-only"}>
              {creator.rating !== undefined ? (
                <li>
                  <RatingCompact rating={creator.rating} className="text-foreground" />
                </li>
              ) : null}
              {creator.experienceSinceYear !== undefined ? (
                <li className="flex items-center gap-1">
                  <Clock aria-hidden className="size-4" />
                  {experienceText(creator.experienceSinceYear)}
                </li>
              ) : null}
              {creator.worksCount > 0 ? (
                <li className={onPictures ? "sr-only" : "flex items-center gap-1"}>
                  <Briefcase aria-hidden className="size-4" />
                  {worksCountText(creator.worksCount)}
                </li>
              ) : null}
            </ul>
          ) : null}
          {creator.tags.length > 0 ? (
            // One line of tags: what does not fit is left out rather than makes the card taller.
            <ul className="flex h-6 flex-wrap gap-2 overflow-hidden">
              {creator.tags.slice(0, MAX_TAGS).map((tag) => (
                <li key={tag} className="flex max-w-full">
                  <Badge variant="outline" className="h-6 max-w-full rounded-full">
                    <span className="truncate">{tag}</span>
                  </Badge>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="mt-auto flex gap-2 @2xl:pt-1">
            <Button asChild className="flex-1 @2xl:flex-none">
              <Link href={href}>Профиль</Link>
            </Button>
            {action}
          </div>
        </div>
      </div>
    </article>
  )
}
