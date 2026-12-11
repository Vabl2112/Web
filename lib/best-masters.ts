import type { CreatorSummary } from "@/lib/catalog"

/** How many feedbacks of the platform's average a showcase is credited with before its own count: few stars weigh little. */
export const PRIOR_FEEDBACKS = 5
/** The average assumed when the platform has none to give. */
const FALLBACK_AVERAGE = 4

/**
 * The score of a showcase for «Лучшие мастера»: its average pulled towards the average of the platform as if it had [PRIOR_FEEDBACKS] more
 * feedbacks of that average (a Bayesian average). One feedback of five stars then does not beat ten of 4.9, and a showcase without
 * feedback has no score at all.
 */
export function weightedRating(creator: CreatorSummary, platformAverage: number | undefined): number | undefined {
  const rating = creator.rating
  if (rating === undefined || rating.count === 0) return undefined
  const prior = platformAverage ?? FALLBACK_AVERAGE
  return (rating.average * rating.count + prior * PRIOR_FEEDBACKS) / (rating.count + PRIOR_FEEDBACKS)
}

/**
 * The best masters of the landing out of [candidates] (the first page of `sort=RATING`): only the showcases with feedback, the highest
 * weighted rating first, then more feedbacks; the order of the API breaks the remaining ties. An empty list leaves the block out.
 */
export function bestMasters(candidates: CreatorSummary[], platformAverage: number | undefined, take: number): CreatorSummary[] {
  return candidates
    .map((creator, index) => ({ creator, index, score: weightedRating(creator, platformAverage) }))
    .filter((entry): entry is { creator: CreatorSummary; index: number; score: number } => entry.score !== undefined)
    .sort((a, b) => b.score - a.score || (b.creator.rating?.count ?? 0) - (a.creator.rating?.count ?? 0) || a.index - b.index)
    .slice(0, take)
    .map((entry) => entry.creator)
}
