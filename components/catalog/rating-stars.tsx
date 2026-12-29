import { Star } from "lucide-react"
import type { Rating } from "@/lib/catalog"
import { feedbackCountText, formatAverage } from "@/lib/format"
import { cn } from "@/lib/utils"

const STARS = [1, 2, 3, 4, 5]

/** How much of a star is filled, by halves: 4.5 is four stars and a half, not five. */
export function filledPart(value: number, star: number): 0 | 50 | 100 {
  const part = Math.round((value - star + 1) * 2) / 2
  return part >= 1 ? 100 : part <= 0 ? 0 : 50
}

/** Five stars for a number of stars, filled up to it with halves. Decoration; the text next to it says the number. */
export function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span aria-hidden className={cn("inline-flex items-center gap-0.5", className)}>
      {STARS.map((star) => {
        const filled = filledPart(value, star)
        return (
          <span key={star} className="relative size-4">
            <Star className="size-4 fill-muted text-muted-foreground/40" />
            {filled > 0 ? (
              <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${filled}%` }}>
                <Star className="size-4 fill-foreground text-foreground" />
              </span>
            ) : null}
          </span>
        )
      })}
    </span>
  )
}

/**
 * The stars of a showcase under its name: the five stars, the average and the number of feedbacks. Nothing while there is no feedback:
 * «Пока нет отзывов» under the name told a buyer only that the master is new (ADR 0038); the tab «Отзывы» still says it in its place.
 */
export function RatingLine({ rating }: { rating?: Rating }) {
  if (rating === undefined) return null
  return (
    <p className="mt-1 flex flex-wrap items-center gap-1">
      <Stars value={rating.average} />
      <span className="ml-1 font-semibold">{formatAverage(rating.average)}</span>
      <span className="text-muted-foreground">({feedbackCountText(rating.count)})</span>
      <span className="sr-only">Средняя оценка {formatAverage(rating.average)} из 5</span>
    </p>
  )
}

/** The same on a card of a list: one amber star, the average and the count; nothing while there is no feedback. */
export function RatingCompact({ rating, className }: { rating?: Rating; className?: string }) {
  if (rating === undefined) return null
  return (
    <p className={cn("flex flex-wrap items-center gap-x-1", className)}>
      <Star aria-hidden className="size-4 fill-amber-400 text-amber-400" />
      <span className="font-medium whitespace-nowrap">{formatAverage(rating.average)}</span>
      <span className="whitespace-nowrap text-muted-foreground">({feedbackCountText(rating.count)})</span>
    </p>
  )
}
