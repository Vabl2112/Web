"use client"

import { type ReactNode, useState } from "react"
import Link from "@/components/link"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { NoPhoto } from "@/components/catalog/no-photo"
import { ComplaintButton } from "@/components/complaint-button"
import { EggImage } from "@/components/egg-image"
import { ImageViewer } from "@/components/image-viewer"
import { WriteButton } from "@/components/messaging/write-button"
import { usePostImpression } from "@/components/views/view-tracker"
import { initialsOf } from "@/lib/auth/initials"
import { formatListingPrice } from "@/lib/format"
import { type Post, postDateText, postMessagePrefill, previewOfText } from "@/lib/posts"
import { cn } from "@/lib/utils"

/**
 * The photos of a post, 4:5, one at a time with arrows and dots, as in the feed of the first web. A click on the photo opens it on the
 * whole screen (ADR 0035); the carousel stays on the photo the viewer was closed on.
 */
function Carousel({ photos, first }: { photos: Post["photos"]; first: boolean }) {
  const [index, setIndex] = useState(0)
  const [viewing, setViewing] = useState<number | null>(null)
  const current = photos[Math.min(index, photos.length - 1)]
  if (!current) return null
  const many = photos.length > 1
  return (
    <div className="relative">
      <button type="button" aria-label="Открыть фото на весь экран" className="block w-full cursor-zoom-in" onClick={() => setViewing(index)}>
        <EggImage image={current} alt="" sizes="(min-width: 640px) 470px, 100vw" priority={first} className="aspect-[4/5] w-full bg-muted object-cover" />
      </button>
      <ImageViewer
        items={photos.map((photo, at) => ({ id: photo.variants[0]?.url ?? String(at), image: photo }))}
        index={viewing}
        onIndexChange={(next) => {
          setViewing(next)
          if (next !== null) setIndex(next)
        }}
        noun="Фото"
      />
      {many ? (
        <>
          <button
            type="button"
            aria-label="Предыдущее фото"
            disabled={index === 0}
            onClick={() => setIndex(index - 1)}
            className="absolute top-1/2 left-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-background/80 shadow disabled:hidden"
          >
            <ChevronLeft aria-hidden className="size-5" />
          </button>
          <button
            type="button"
            aria-label="Следующее фото"
            disabled={index === photos.length - 1}
            onClick={() => setIndex(index + 1)}
            className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-background/80 shadow disabled:hidden"
          >
            <ChevronRight aria-hidden className="size-5" />
          </button>
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5" aria-label={`Фото ${index + 1} из ${photos.length}`} role="img">
            {photos.map((photo, dot) => (
              <span key={dot} className={cn("size-1.5 rounded-full bg-white/60", dot === index && "bg-white")} />
            ))}
          </div>
        </>
      ) : null}
    </div>
  )
}

/** The text of a post: the beginning with "ещё", the whole of it after a click. */
function PostText({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  const { shown, cut } = previewOfText(text)
  return (
    <p className="text-sm whitespace-pre-line">
      {open || !cut ? text : shown}
      {cut && !open ? (
        <button type="button" className="ml-1 text-muted-foreground hover:underline" onClick={() => setOpen(true)}>
          ещё
        </button>
      ) : null}
    </p>
  )
}

interface PostCardProps {
  post: Post
  /** It stands at the top of the page, so its photo loads before the others. */
  first?: boolean
  /** The line of the feed above the post: why it is recommended. */
  note?: string
  /** What stands on the right of the author: in the feed "Подписаться" of a recommendation. */
  aside?: ReactNode
}

/**
 * A post as the public sees it (ADR 0025): the author with the date, the photos, the text, the listings it points at (only those that
 * are public now) and "Написать", whose first message starts with the beginning of the post. No likes, no comments. The flag of a complaint
 * stands at the bottom, so that the name of the master has room on a phone (ADR 0078).
 */
export function PostCard({ post, first = false, note, aside }: PostCardProps) {
  // A post counts as seen once half of it was on the screen (ADR 0032): in the feed and on a showcase.
  const seen = usePostImpression<HTMLElement>(post.id)
  return (
    <article ref={seen} className="flex flex-col overflow-hidden rounded-xl border border-border bg-card" aria-label={`Пост ${post.author.displayName}`}>
      {note ? <p className="border-b border-border px-3 py-2 text-xs text-muted-foreground">{note}</p> : null}
      <header className="flex items-center gap-3 p-3 max-[359px]:gap-2">
        <Link href={`/creators/${post.creatorId}`} className="flex min-w-0 flex-1 items-center gap-3 max-[359px]:gap-2">
          {post.author.avatar ? (
            <EggImage image={post.author.avatar} alt="" sizes="40px" className="size-10 shrink-0 rounded-full object-cover" />
          ) : (
            <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold text-muted-foreground">
              {initialsOf(post.author.displayName)}
            </span>
          )}
          <span className="flex min-w-0 flex-col">
            {/* Two lines: names of studios often begin alike, and «Студия кер…» names nobody (ADR 0078). */}
            <span className="line-clamp-2 leading-snug font-semibold text-balance max-[359px]:text-sm">{post.author.displayName}</span>
            <time dateTime={post.publishedAt} className="text-xs text-muted-foreground">
              {postDateText(post.publishedAt)}
            </time>
          </span>
        </Link>
        {aside}
      </header>
      <Carousel photos={post.photos} first={first} />
      <div className="flex flex-col gap-3 p-3">
        {post.text ? <PostText text={post.text} /> : null}
        {post.listings.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {post.listings.map((listing) => (
              <li key={listing.id}>
                <Link href={`/listings/${listing.id}`} className="flex items-center gap-3 rounded-lg border border-border p-2 hover:bg-muted">
                  {listing.photo ? (
                    <EggImage image={listing.photo} alt="" sizes="48px" className="size-12 shrink-0 rounded-md object-cover" />
                  ) : (
                    <NoPhoto type={listing.type} className="size-12 shrink-0 rounded-md" iconClassName="size-5" />
                  )}
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-medium">{listing.title}</span>
                    <span className="text-sm text-muted-foreground">{formatListingPrice(listing)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="flex items-center gap-2">
          <WriteButton creatorId={post.creatorId} prefill={postMessagePrefill(post.text)} variant="outline" />
          <ComplaintButton targetKind="POST" targetId={post.id} iconOnly className="ml-auto" />
        </div>
      </div>
    </article>
  )
}
