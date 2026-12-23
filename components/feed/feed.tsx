"use client"

import { Suspense, useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { MoreButton } from "@/components/catalog/more-button"
import { PostCard } from "@/components/catalog/post-card"
import { SubscribeButton } from "@/components/catalog/subscribe-button"
import { FormAlert } from "@/components/auth/form-alert"
import { CaughtUp, CreatorsColumn, CreatorsRail, ListingsRail } from "@/components/feed/feed-rails"
import { Footer } from "@/components/footer"
import { Header } from "@/components/header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
import { CONTENT_TARGET } from "@/lib/content"
import { FEED_PAGE_SIZE, type FeedItem, type FeedPage, REASON_LABELS, feedItemKey, feedKey, isDrawable, sideCreatorsOf } from "@/lib/feed"
import { useMore } from "@/lib/use-more"

/** Reads the next page when the end of the feed comes near, as a feed does; the button stays for a keyboard and for a failure. */
function useEndOfFeed(enabled: boolean, onReach: () => void) {
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = end.current
    if (!enabled || !node || typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) onReach()
    }, { rootMargin: "800px 0px" })
    observer.observe(node)
    return () => observer.disconnect()
  }, [enabled, onReach])
  return end
}

function FeedPlace({ item, cityId }: { item: FeedItem; cityId?: string }) {
  switch (item.kind) {
    case "POST":
      return item.post ? (
        <PostCard
          post={item.post}
          aside={
            item.recommended ? (
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span className="text-xs text-muted-foreground">Рекомендация</span>
                {/* Why it is recommended (ADR 0032): the categories one follows, writes to or orders from, else the city. */}
                {item.reason ? <span className="text-[11px] text-muted-foreground">{REASON_LABELS[item.reason]}</span> : null}
                <SubscribeButton creatorId={item.post.creatorId} initialCount={0} initialSubscribed={false} compact />
              </div>
            ) : null
          }
        />
      ) : null
    case "LISTINGS":
      return <ListingsRail listings={item.listings ?? []} cityId={cityId} />
    case "CREATORS":
      // On a computer the masters stand in the right column, so the stream keeps the posts and the goods.
      return <CreatorsRail creators={item.creators ?? []} cityId={cityId} className="lg:hidden" />
    case "CAUGHT_UP":
      return <CaughtUp />
  }
}

function EmptyFeed() {
  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-border p-8 text-center">
      <p className="text-muted-foreground">В ленте пока пусто: мастера ещё не написали постов. Загляните в разделы сайта.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild variant="outline">
          <Link href="/creators">Мастера</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/gallery">Фотогалерея</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/listings">Услуги и товары</Link>
        </Button>
      </div>
    </div>
  )
}

/** The feed after its first page: the next pages are added at the end, without repeats, as the cursor of the server leads. */
function FeedStream({ initial, cityId }: { initial: FeedPage; cityId?: string }) {
  const loadPage = useCallback(
    (cursor: string) => unwrap(api.GET("/v1/feed", { params: { query: { cityId, cursor, limit: FEED_PAGE_SIZE } } })),
    [cityId],
  )
  const { items, hasMore, loading, failure, loadMore } = useMore(initial, loadPage)
  const end = useEndOfFeed(hasMore && !loading && failure === null, loadMore)
  const shown = items.filter(isDrawable)
  const side = sideCreatorsOf(items)

  return (
    <div className="mx-auto flex w-full max-w-5xl justify-center gap-10">
      <div className="flex w-full max-w-[470px] flex-col gap-6">
        {shown.length === 0 && !hasMore ? <EmptyFeed /> : null}
        {shown.map((item, index) => (
          <FeedPlace key={feedItemKey(item, index)} item={item} cityId={cityId} />
        ))}
        <div ref={end} aria-hidden />
        <MoreButton hasMore={hasMore} loading={loading} failure={failure} onMore={loadMore} />
      </div>
      {side.length > 0 ? (
        <aside className="hidden w-72 shrink-0 lg:block">
          <div className="sticky top-24">
            <CreatorsColumn creators={side} cityId={cityId} />
          </div>
        </aside>
      ) : null}
    </div>
  )
}

function FeedSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-[470px] flex-col gap-6" aria-busy>
      <span className="sr-only">Загружаем ленту…</span>
      {[0, 1].map((place) => (
        <div key={place} className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <Skeleton className="size-10 rounded-full" />
            <Skeleton className="h-4 w-40" />
          </div>
          <Skeleton className="aspect-[4/5] w-full rounded-xl" />
        </div>
      ))}
    </div>
  )
}

/** The feed of a signed-in person for the city of the header (`cityId` of the address), mixed by the server (ADR 0025). */
function FeedBody() {
  const cityId = useSearchParams().get("cityId") ?? undefined
  const key = feedKey(cityId)
  // The feed is read anew at every opening (ADR 0025), with no cache shared between openings: coming back after following a master
  // shows the posts of that master at once.
  const [first, setFirst] = useState<{ key: string; page?: FeedPage; failure?: string }>()
  useEffect(() => {
    let open = true
    unwrap(api.GET("/v1/feed", { params: { query: { cityId, limit: FEED_PAGE_SIZE } } })).then(
      (page) => open && setFirst({ key, page }),
      (error: unknown) => open && setFirst({ key, failure: errorTextOf(error) }),
    )
    return () => {
      open = false
    }
  }, [cityId, key])
  const data = first?.key === key ? first.page : undefined
  if (first?.key === key && first.failure) return <FormAlert message={first.failure} />
  if (!data) return <FeedSkeleton />
  // A new city is a new feed: the stream starts again from its first page.
  return <FeedStream key={feedKey(cityId)} initial={data} cityId={cityId} />
}

/** The page of the feed with the header and the footer: `/feed` for everybody who signed in, and `/` for a buyer. */
export function FeedScreen() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main {...CONTENT_TARGET} className="flex flex-1 scroll-mt-16 flex-col gap-6 px-4 py-6 outline-none sm:py-8">
        <h1 className="sr-only">Лента</h1>
        <Suspense fallback={<FeedSkeleton />}>
          <FeedBody />
        </Suspense>
      </main>
      <Footer signedIn />
    </div>
  )
}
