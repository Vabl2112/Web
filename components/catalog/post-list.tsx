"use client"

import { MoreButton } from "@/components/catalog/more-button"
import { PostCard } from "@/components/catalog/post-card"
import { api } from "@/lib/api/client"
import { type Page, unwrap } from "@/lib/api/hooks"
import type { Post } from "@/lib/posts"
import { useMore } from "@/lib/use-more"

/** The tab "Посты" of a showcase: the approved posts, the newest first, in one column as wide as a post of the feed. */
export function PostList({ initial, creatorId }: { initial: Page<Post>; creatorId: string }) {
  const { items, hasMore, loading, failure, loadMore } = useMore(`posts-${creatorId}`, initial, (cursor) =>
    unwrap(api.GET("/v1/creators/{id}/posts", { params: { path: { id: creatorId }, query: { cursor } } })),
  )
  return (
    <div className="mx-auto flex max-w-[470px] flex-col gap-6">
      {items.map((post) => (
        <PostCard key={post.id} post={post} />
      ))}
      <MoreButton hasMore={hasMore} loading={loading} failure={failure} onMore={loadMore} />
    </div>
  )
}
