import { describe, expect, it } from "vitest"
import type { CreatorSummary } from "@/lib/catalog"
import { type FeedItem, feedItemKey, feedKey, isDrawable, sideCreatorsOf } from "@/lib/feed"
import type { Post } from "@/lib/posts"

const CERAMICS = { id: "0192f1c6-1111-7000-8000-000000000001", slug: "ceramics", name: "Керамика" }

const creator = (id: string): CreatorSummary => ({ id, displayName: `Мастер ${id}`, category: CERAMICS, tags: [], verified: false, worksCount: 0, previews: [] })

const post: Post = {
  id: "0192f1c6-5555-7000-8000-000000000005",
  creatorId: "0192f1c6-6666-7000-8000-000000000006",
  author: { displayName: "Анна Керамика" },
  photos: [],
  listings: [],
  publishedAt: "2026-12-04T10:00:00Z",
}

describe("the places of the feed (ADR 0025)", () => {
  it("draws a post, a rail with cards and the line of the end of the subscriptions, and leaves out what is empty", () => {
    expect(isDrawable({ kind: "POST", post })).toBe(true)
    expect(isDrawable({ kind: "POST" })).toBe(false)
    expect(isDrawable({ kind: "CREATORS", creators: [creator("a")] })).toBe(true)
    expect(isDrawable({ kind: "CREATORS", creators: [] })).toBe(false)
    expect(isDrawable({ kind: "LISTINGS" })).toBe(false)
    expect(isDrawable({ kind: "CAUGHT_UP" })).toBe(true)
  })

  it("keys a post by its place and id and a rail by its place, so a next page does not redraw the first", () => {
    expect(feedItemKey({ kind: "POST", post }, 3)).toBe(`3-post-${post.id}`)
    expect(feedItemKey({ kind: "LISTINGS", listings: [] }, 4)).toBe("4-LISTINGS")
  })

  it("keeps one feed for every city", () => {
    expect(feedKey(undefined)).toBe("feed-all")
    expect(feedKey("kazan")).toBe("feed-kazan")
  })

  it("puts the first rail of masters into the right column", () => {
    const items: FeedItem[] = [
      { kind: "CREATORS", creators: [] },
      { kind: "POST", post },
      { kind: "CREATORS", creators: [creator("a"), creator("b")] },
      { kind: "CREATORS", creators: [creator("c")] },
    ]
    expect(sideCreatorsOf(items).map((item) => item.id)).toEqual(["a", "b"])
    expect(sideCreatorsOf([{ kind: "POST", post }])).toEqual([])
  })
})
