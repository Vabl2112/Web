import type { components } from "@/lib/api/schema"
import type { CreatorSummary } from "@/lib/catalog"

type Schemas = components["schemas"]
export type FeedItem = Schemas["FeedItem"]
export type FeedPage = Schemas["FeedPage"]
export type RecommendationReason = Schemas["RecommendationReason"]

/** Why the feed recommends a post, said under the mark «Рекомендация» (ADR 0032). */
export const REASON_LABELS: Record<RecommendationReason, string> = {
  INTERESTS: "Рекомендация по вашим интересам",
  CITY: "Рекомендация в вашем городе",
}

/** How many places of the feed one page holds; posts and rails count alike (ADR 0025). */
export const FEED_PAGE_SIZE = 20

export const FEED_KEY_PREFIX = "feed-"

/** The key of the first page of the feed: a new city is a new feed, since the server mixes it for the city. */
export const feedKey = (cityId: string | undefined) => `${FEED_KEY_PREFIX}${cityId ?? "all"}`

/** Whether the page at [pathname] is the feed: `/` of a person who buys, and `/feed`. */
export const feedIsAt = (pathname: string) => pathname === "/" || pathname === "/feed"

/** A key that stays the same when the next page is added after the item, so React keeps the cards it already drew. */
export function feedItemKey(item: FeedItem, index: number): string {
  return item.kind === "POST" && item.post ? `${index}-post-${item.post.id}` : `${index}-${item.kind}`
}

/** A place of the feed that has something to draw: a post with its post, a rail with at least one card, the line "Вы всё посмотрели". */
export function isDrawable(item: FeedItem): boolean {
  switch (item.kind) {
    case "POST":
      return item.post !== undefined
    case "LISTINGS":
      return (item.listings?.length ?? 0) > 0
    case "CREATORS":
      return (item.creators?.length ?? 0) > 0
    case "CAUGHT_UP":
      return true
  }
}

/**
 * The masters of the right column on a computer, where the rail of masters leaves the stream (ADR 0025): the first rail of the feed read
 * so far. Later rails show the next masters, but the column holds one list, so it keeps the first one.
 */
export function sideCreatorsOf(items: readonly FeedItem[]): CreatorSummary[] {
  return items.find((item) => item.kind === "CREATORS" && (item.creators?.length ?? 0) > 0)?.creators ?? []
}
