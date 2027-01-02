"use client"

import { Suspense, useCallback, useEffect, useState } from "react"
import Link from "@/components/link"
import { useSearchParams } from "next/navigation"
import { CityLink } from "@/components/city-link"
import { MoreButton } from "@/components/catalog/more-button"
import { PostCard } from "@/components/catalog/post-card"
import { SubscribeButton } from "@/components/catalog/subscribe-button"
import { CaughtUp, CreatorsColumn, CreatorsRail, ListingsRail } from "@/components/feed/feed-rails"
import { Footer } from "@/components/footer"
import { Header } from "@/components/header"
import { useReadAtStart } from "@/components/known-at-start"
import { LoadFailure } from "@/components/load-failure"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useCity } from "@/hooks/use-city"
import { useEndReached } from "@/hooks/use-end-reached"
import { unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
import { useGet } from "@/lib/api/hooks"
import { CONTENT_TARGET } from "@/lib/content"
import { FEED_PAGE_SIZE, type FeedItem, type FeedPage, REASON_LABELS, feedItemKey, feedKey, isDrawable, sideCreatorsOf } from "@/lib/feed"
import { firstPageOf, keepFirstPage } from "@/lib/grown-lists"
import { feedOf } from "@/lib/reads"
import { useMore } from "@/lib/use-more"

function FeedPlace({ item, cityId, first }: { item: FeedItem; cityId?: string; first: boolean }) {
  switch (item.kind) {
    case "POST":
      return item.post ? (
        <PostCard
          post={item.post}
          first={first}
          // Why it is recommended (ADR 0032): the categories one follows, writes to or orders from, else the city.
          note={item.recommended ? (item.reason ? REASON_LABELS[item.reason] : "Рекомендация") : undefined}
          aside={item.recommended ? <SubscribeButton creatorId={item.post.creatorId} initialCount={0} initialSubscribed={false} compact /> : null}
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

/** How many masters and listings an empty feed offers. */
const OFFERED = 8
const QUIET = { shouldRetryOnError: false, revalidateOnFocus: false } as const

/**
 * A feed with no posts yet: the masters to follow and what they sell, so that the front page of a buyer is not a blank one (ADR 0061).
 * A city where nobody works yet gives way to all of them, and says so.
 */
function EmptyFeed({ cityId }: { cityId?: string }) {
  const masters = useGet(`feed-masters-${cityId ?? ""}`, () => api.GET("/v1/creators", { params: { query: { cityId, limit: OFFERED } } }), QUIET)
  const goods = useGet(`feed-goods-${cityId ?? ""}`, () => api.GET("/v1/listings", { params: { query: { cityId, limit: OFFERED } } }), QUIET)
  const nobodyHere = cityId !== undefined && masters.data?.items.length === 0 && goods.data?.items.length === 0
  if (nobodyHere) {
    return (
      <>
        <p className="rounded-xl border border-dashed border-border p-6 text-center text-muted-foreground">
          В вашем городе мастеров пока нет. Вот что есть в других.
        </p>
        <EmptyFeed />
      </>
    )
  }
  return (
    <>
      <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-border p-6 text-center">
        <p className="text-muted-foreground">
          Постов пока нет. Подпишитесь на мастеров, и то, что они напишут, появится здесь.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button asChild variant="outline">
            <CityLink href="/creators">Мастера</CityLink>
          </Button>
          <Button asChild variant="outline">
            <Link href="/gallery">Фотогалерея</Link>
          </Button>
          <Button asChild variant="outline">
            <CityLink href="/listings">Услуги и товары</CityLink>
          </Button>
        </div>
      </div>
      {masters.data && masters.data.items.length > 0 ? <CreatorsRail creators={masters.data.items} cityId={cityId} subscribe="ask" /> : null}
      {goods.data && goods.data.items.length > 0 ? <ListingsRail listings={goods.data.items} cityId={cityId} /> : null}
    </>
  )
}

/** The feed after its first page: the next pages are added at the end, without repeats, as the cursor of the server leads. */
function FeedStream({ initial, cityId }: { initial: FeedPage; cityId?: string }) {
  const loadPage = useCallback(
    (cursor: string) => unwrap(api.GET("/v1/feed", { params: { query: { cityId, cursor, limit: FEED_PAGE_SIZE } } })),
    [cityId],
  )
  const { items, hasMore, loading, failure, loadMore } = useMore(feedKey(cityId), initial, loadPage)
  const end = useEndReached<HTMLDivElement>(hasMore && !loading && failure === null, loadMore, "800px 0px")
  const shown = items.filter(isDrawable)
  const side = sideCreatorsOf(items)

  return (
    <div className="mx-auto flex w-full max-w-5xl justify-center gap-10">
      <div className="flex w-full max-w-[470px] flex-col gap-6">
        {shown.length === 0 && !hasMore ? <EmptyFeed cityId={cityId} /> : null}
        {shown.map((item, index) => (
          <FeedPlace key={feedItemKey(item, index)} item={item} cityId={cityId} first={index === 0} />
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

/** The feed of a signed-in person for the city of the header (of the address, else the one chosen last), mixed by the server (ADR 0025). */
function FeedBody() {
  const remembered = useCity()
  const cityId = useSearchParams().get("cityId") ?? remembered?.id
  const key = feedKey(cityId)
  // The feed is read anew at every opening (ADR 0025), with no cache shared between openings: coming back after following a master
  // shows the posts of that master at once. «Назад» from a card is no new opening: the feed stands where it was left (ADR 0062).
  // A page opened by its address comes with the feed in it (ADR 0086).
  const atStart = useReadAtStart<FeedPage>(key)
  const [first, setFirst] = useState<{ key: string; page?: FeedPage; failure?: string } | undefined>(() => {
    const page = firstPageOf<FeedPage>(key) ?? atStart
    return page && { key, page }
  })
  useEffect(() => {
    if (atStart) keepFirstPage(key, atStart)
    // Only what came with the page, under the key it came with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const known = first?.key === key && first.page !== undefined
  const read = useCallback(
    (isOpen: () => boolean) =>
      unwrap(feedOf(cityId).load(api)).then(
        (page) => {
          if (!isOpen()) return
          keepFirstPage(key, page)
          setFirst({ key, page })
        },
        (error: unknown) => {
          if (isOpen()) setFirst({ key, failure: errorTextOf(error) })
        },
      ),
    [cityId, key],
  )
  useEffect(() => {
    if (known) return
    let open = true
    void read(() => open)
    return () => {
      open = false
    }
  }, [known, read])
  const data = first?.key === key ? first.page : undefined
  if (first?.key === key && first.failure) return <LoadFailure message={first.failure} onRetry={() => read(() => true)} />
  if (!data) return <FeedSkeleton />
  // A new city is a new feed: the stream starts again from its first page.
  return <FeedStream key={feedKey(cityId)} initial={data} cityId={cityId} />
}

/** The page of the feed with the header and the footer: `/feed` for everybody who signed in, and `/` for a buyer. */
export function FeedScreen() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main {...CONTENT_TARGET} className="flex flex-1 flex-col gap-6 px-4 py-6 outline-none sm:py-8">
        <h1 className="sr-only">Лента</h1>
        <Suspense fallback={<FeedSkeleton />}>
          <FeedBody />
        </Suspense>
      </main>
      <Footer signedIn />
    </div>
  )
}
