"use client"

import Link from "@/components/link"
import { useState } from "react"
import { EmptyState, MoreButton } from "@/components/catalog/more-button"
import { MasonryGrid } from "@/components/catalog/masonry-grid"
import { EggImage } from "@/components/egg-image"
import { ImageViewer } from "@/components/image-viewer"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { api } from "@/lib/api/client"
import { type Page, unwrap } from "@/lib/api/hooks"
import { initialsOf } from "@/lib/auth/initials"
import { type CatalogQuery, type GalleryItem, type PortfolioItem, catalogHref, continuedHref, galleryApiQuery } from "@/lib/catalog"
import { useMore } from "@/lib/use-more"

/** Who made a work of the gallery and the way to the showcase, under the work on the whole screen. */
function GalleryAuthorRow({ item }: { item: GalleryItem }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <span className="flex min-w-0 items-center gap-2">
        <Avatar className="size-8 shrink-0">
          {item.author.avatar ? (
            <EggImage image={item.author.avatar} alt="" sizes="32px" className="size-full object-cover" />
          ) : (
            <AvatarFallback className="text-xs text-foreground">{initialsOf(item.author.displayName)}</AvatarFallback>
          )}
        </Avatar>
        <span className="truncate text-sm text-white/90">
          {item.author.displayName} · {item.category.name}
        </span>
      </span>
      <Button asChild size="sm" variant="secondary">
        <Link href={`/creators/${item.creatorId}`}>Витрина мастера</Link>
      </Button>
    </div>
  )
}

/**
 * The works of the gallery: a click opens the work on the whole screen with the way to the showcase of its creator, and the tile stays a
 * link to that showcase for a new tab (AC-04, ADR 0035).
 */
export function GalleryList({ initial, query }: { initial: Page<GalleryItem>; query: CatalogQuery }) {
  const { items, cursor, hasMore, loading, failure, loadMore } = useMore(catalogHref("/gallery", query), initial, (cursor) =>
    unwrap(api.GET("/v1/gallery", { params: { query: { ...galleryApiQuery(query), cursor } } })),
  )
  const [open, setOpen] = useState<number | null>(null)
  if (items.length === 0) return <EmptyState>В этой категории пока нет работ.</EmptyState>
  return (
    <div className="flex flex-col gap-6">
      <MasonryGrid
        first
        tiles={items.map((item) => ({
          id: item.id,
          image: item.image,
          title: item.title,
          author: { name: item.author.displayName, avatar: item.author.avatar },
          href: `/creators/${item.creatorId}`,
        }))}
        onOpen={setOpen}
      />
      <MoreButton hasMore={hasMore} loading={loading} failure={failure} href={continuedHref("/gallery", query, cursor)} onMore={loadMore} />
      <ImageViewer
        items={items.map((item) => ({ id: item.id, image: item.image, title: item.title, details: <GalleryAuthorRow item={item} /> }))}
        index={open}
        onIndexChange={setOpen}
        hasMore={hasMore}
        onReachEnd={loadMore}
      />
    </div>
  )
}

/**
 * The works of one showcase, in the order the creator chose. The visitor is already on the showcase, so a tile only opens the work on the
 * whole screen (ADR 0035).
 */
export function PortfolioList({ initial, creatorId }: { initial: Page<PortfolioItem>; creatorId: string }) {
  const { items, hasMore, loading, failure, loadMore } = useMore(`works-${creatorId}`, initial, (cursor) =>
    unwrap(api.GET("/v1/creators/{id}/portfolio-items", { params: { path: { id: creatorId }, query: { cursor } } })),
  )
  const [open, setOpen] = useState<number | null>(null)
  return (
    <div className="flex flex-col gap-6">
      <MasonryGrid first tiles={items.map((item) => ({ id: item.id, image: item.image, title: item.title }))} onOpen={setOpen} />
      <MoreButton hasMore={hasMore} loading={loading} failure={failure} onMore={loadMore} />
      <ImageViewer
        items={items.map((item) => ({ id: item.id, image: item.image, title: item.title }))}
        index={open}
        onIndexChange={setOpen}
        hasMore={hasMore}
        onReachEnd={loadMore}
      />
    </div>
  )
}
