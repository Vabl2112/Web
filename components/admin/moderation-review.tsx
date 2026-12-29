"use client"

import { useState } from "react"
import Link from "@/components/link"
import { useRouter } from "next/navigation"
import { ChevronDown } from "lucide-react"
import { DecisionHistory } from "@/components/admin/decision-history"
import { useDecisionNotice } from "@/components/admin/decision-notice"
import { NoAccess } from "@/components/admin/no-access"
import { ReasonDialog } from "@/components/admin/reason-dialog"
import { FormAlert } from "@/components/auth/form-alert"
import { ReviewBadge, ShowcaseStatusBadge } from "@/components/cabinet/badges"
import { CreatorProfileHeader } from "@/components/catalog/creator-profile-header"
import { CalculatorView } from "@/components/catalog/calculator-card"
import { EggImage } from "@/components/egg-image"
import { ImageViewer, type ViewerItem } from "@/components/image-viewer"
import { PhotoTiles } from "@/components/photo-tiles"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { VerifiedBadge } from "@/components/catalog/verified-badge"
import { LoadFailure } from "@/components/load-failure"
import { expectOk, unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { ApiError, errorTextOf } from "@/lib/api/errors"
import { useGet } from "@/lib/api/hooks"
import { creatorKey, refreshAdmin } from "@/lib/admin-hooks"
import { type ReviewStatus, suspensionText } from "@/lib/cabinet"
import type { Calculator } from "@/lib/calculator"
import { LISTING_TYPE_LABELS } from "@/lib/catalog"
import { formatListingPrice } from "@/lib/format"
import { quickReviewsText } from "@/lib/metrics"
import {
  type AdminCreatorView,
  type ContentRef,
  type ModerationQueueState,
  mainDecisionOf,
  nextInQueue,
  pendingRefsOf,
  postsForReview,
  previewOf,
  queueHref,
  queueOf,
  reviewHref,
  splitForReview,
} from "@/lib/moderation"
import { ACCOUNT_STATUS_LABELS } from "@/lib/people"
import { cn } from "@/lib/utils"

type Dialog = { kind: "reject" } | { kind: "suspend" } | { kind: "suspend-user" } | { kind: "reject-content"; ref: ContentRef }

interface DecisionProps {
  status: ReviewStatus
  busy: boolean
  /** On a narrow tile: the buttons share its width, and stand one under the other when both do not fit. */
  onTile?: boolean
  onApprove(): void
  onReject(): void
}

/** The two buttons of one piece of content; only content that waits can be decided. */
function Decision({ status, busy, onTile = false, onApprove, onReject }: DecisionProps) {
  if (status !== "PENDING") return null
  const width = onTile ? "grow" : undefined
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" className={width} disabled={busy} onClick={onApprove}>
        Одобрить
      </Button>
      <Button size="sm" variant="outline" className={width} disabled={busy} onClick={onReject}>
        Отклонить
      </Button>
    </div>
  )
}

interface ControlsProps {
  busy: boolean
  approveContent(ref: ContentRef): void
  rejectContent(ref: ContentRef): void
}

function photosOf(listing: AdminCreatorView["listings"][number]): ViewerItem[] {
  return listing.photos.map((photo) => ({ id: photo.id, image: photo.image, title: listing.title }))
}

/** A photo that is to be judged; a click opens it on the whole screen, with the arrows to its neighbours. */
function OpenPhoto({ item, sizes, className, onOpen }: { item: ViewerItem; sizes: string; className?: string; onOpen(): void }) {
  return (
    <button type="button" className="block w-full cursor-zoom-in" aria-label={`Открыть крупно: ${item.title ?? "фото"}`} onClick={onOpen}>
      <EggImage image={item.image} alt="" sizes={sizes} className={cn("aspect-square w-full rounded-lg object-cover", className)} />
    </button>
  )
}

/** The calculator as the visitors use it. It has no decision of its own: it goes out with the showcase, and later changes at once (ADR 0018). */
function CalculatorSection({ calculator, published }: { calculator: Calculator; published: boolean }) {
  return (
    <section className="flex flex-col gap-3" aria-label="Калькулятор">
      <h2 className="text-xl font-semibold">Калькулятор</h2>
      <p className="text-sm text-muted-foreground">
        {published
          ? "Посетители видят его сразу, без отдельной проверки. Если в текстах контакты или реклама, приостановите витрину и напишите причину."
          : "Отдельного решения по нему нет: он выйдет вместе с витриной. Если в текстах контакты или реклама, отклоните витрину и напишите причину."}
      </p>
      <div className="rounded-xl border border-border p-4">
        <CalculatorView calculator={calculator} />
      </div>
    </section>
  )
}

interface PartProps {
  controls: ControlsProps
  onOpen(items: ViewerItem[], index: number): void
}

/** The avatar the visitors see and the new one that waits. */
function AvatarSection({ profile, controls }: { profile: AdminCreatorView["profile"]; controls: ControlsProps }) {
  const { busy, approveContent, rejectContent } = controls
  if (!profile.avatar && !profile.pendingAvatar) return null
  return (
    <section aria-label="Аватар" className="flex flex-wrap gap-6">
      {profile.avatar ? (
        <figure className="flex flex-col items-center gap-2 text-sm">
          <EggImage image={profile.avatar.image} alt="" sizes="96px" className="size-24 rounded-full object-cover" />
          <figcaption className="flex flex-col items-center gap-2">
            <span>{profile.avatar.reviewStatus === "APPROVED" ? "Опубликованный аватар" : "Аватар"}</span>
            <ReviewBadge status={profile.avatar.reviewStatus} />
            {profile.pendingAvatar === undefined ? (
              <Decision
                status={profile.avatar.reviewStatus}
                busy={busy}
                onApprove={() => approveContent({ kind: "AVATAR" })}
                onReject={() => rejectContent({ kind: "AVATAR" })}
              />
            ) : null}
          </figcaption>
        </figure>
      ) : null}
      {profile.pendingAvatar ? (
        <figure className="flex flex-col items-center gap-2 text-sm">
          <EggImage image={profile.pendingAvatar.image} alt="" sizes="96px" className="size-24 rounded-full object-cover" />
          <figcaption className="flex flex-col items-center gap-2">
            <span>Новый аватар</span>
            <ReviewBadge status={profile.pendingAvatar.reviewStatus} />
            <Decision
              status={profile.pendingAvatar.reviewStatus}
              busy={busy}
              onApprove={() => approveContent({ kind: "AVATAR" })}
              onReject={() => rejectContent({ kind: "AVATAR" })}
            />
          </figcaption>
        </figure>
      ) : null}
    </section>
  )
}

function WorksSection({ portfolioItems, controls, onOpen }: { portfolioItems: AdminCreatorView["portfolioItems"] } & PartProps) {
  const { busy, approveContent, rejectContent } = controls
  const works = portfolioItems.map((item): ViewerItem => ({ id: item.id, image: item.image, title: item.title ?? item.category.name }))
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">Работы: {portfolioItems.length}</h2>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {portfolioItems.map((item, index) => (
          <li key={item.id} className="flex flex-col gap-2 rounded-xl border border-border p-3">
            <OpenPhoto item={works[index]} sizes="(min-width: 768px) 25vw, 50vw" onOpen={() => onOpen(works, index)} />
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <ReviewBadge status={item.reviewStatus} />
              <span className="truncate">{item.title ?? item.category.name}</span>
            </div>
            <Decision
              status={item.reviewStatus}
              busy={busy}
              onTile
              onApprove={() => approveContent({ kind: "PORTFOLIO_ITEM", id: item.id })}
              onReject={() => rejectContent({ kind: "PORTFOLIO_ITEM", id: item.id })}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}

interface PostsSectionProps {
  posts: AdminCreatorView["posts"]
  /** All the listings of the showcase, for the names of those a post is about. */
  listings: AdminCreatorView["listings"]
  controls: ControlsProps
}

function PostsSection({ posts, listings, controls }: PostsSectionProps) {
  const { busy, approveContent, rejectContent } = controls
  return (
    <section className="flex flex-col gap-3" aria-label="Посты">
      <h2 className="text-xl font-semibold">Посты: {posts.length}</h2>
      <ul className="flex flex-col gap-3">
        {postsForReview(posts).map((post) => (
          <li key={post.id} className="flex flex-col gap-3 rounded-xl border border-border p-4">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <ReviewBadge status={post.reviewStatus} />
              {post.changedSinceReview ? <Badge variant="outline">Изменён после проверки</Badge> : null}
              {post.listingIds.length > 0 ? (
                <span className="text-muted-foreground">
                  Позиции: {post.listingIds.map((id) => listings.find((listing) => listing.id === id)?.title ?? "удалена").join(", ")}
                </span>
              ) : null}
            </div>
            {post.text ? <p className="text-sm leading-relaxed whitespace-pre-line">{post.text}</p> : null}
            {post.photos.length > 0 ? (
              <PhotoTiles photos={post.photos} label="Фото поста" className="grid-cols-[repeat(auto-fill,7rem)]" sizes="112px" tileStyle={{ aspectRatio: "4 / 5" }} />
            ) : null}
            <Decision
              status={post.reviewStatus}
              busy={busy}
              onApprove={() => approveContent({ kind: "POST", id: post.id })}
              onReject={() => rejectContent({ kind: "POST", id: post.id })}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}

function ListingsSection({ listings, controls, onOpen }: { listings: AdminCreatorView["listings"] } & PartProps) {
  const { busy, approveContent, rejectContent } = controls
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">Позиции: {listings.length}</h2>
      <ul className="flex flex-col gap-3">
        {listings.map((listing) => (
          <li key={listing.id} className="flex flex-col gap-3 rounded-xl border border-border p-4">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="min-w-0 font-semibold wrap-anywhere">{listing.title}</h3>
              <Badge variant="outline">{LISTING_TYPE_LABELS[listing.type]}</Badge>
              <ReviewBadge status={listing.reviewStatus} />
              <span className="ml-auto font-medium">{formatListingPrice(listing)}</span>
            </div>
            {listing.description ? <p className="text-sm leading-relaxed whitespace-pre-line">{listing.description}</p> : null}
            <Decision
              status={listing.reviewStatus}
              busy={busy}
              onApprove={() => approveContent({ kind: "LISTING", id: listing.id })}
              onReject={() => rejectContent({ kind: "LISTING", id: listing.id })}
            />
            {listing.photos.length > 0 ? (
              <ul className="flex flex-wrap gap-3">
                {listing.photos.map((photo, index) => (
                  <li key={photo.id} className="flex w-32 flex-col gap-2">
                    <OpenPhoto item={photosOf(listing)[index]} sizes="128px" onOpen={() => onOpen(photosOf(listing), index)} />
                    <ReviewBadge status={photo.reviewStatus} />
                    <Decision
                      status={photo.reviewStatus}
                      busy={busy}
                      onTile
                      onApprove={() => approveContent({ kind: "LISTING_PHOTO", id: photo.id })}
                      onReject={() => rejectContent({ kind: "LISTING_PHOTO", id: photo.id })}
                    />
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  )
}

type ContentParts = Pick<AdminCreatorView, "portfolioItems" | "posts" | "listings">

/** The works, the posts and the listings of one part of the content; a kind that has none is left out. */
function ContentSections({ content, view, controls, onOpen }: { content: ContentParts; view: AdminCreatorView } & PartProps) {
  return (
    <>
      {content.portfolioItems.length > 0 ? <WorksSection portfolioItems={content.portfolioItems} controls={controls} onOpen={onOpen} /> : null}
      {content.posts.length > 0 ? <PostsSection posts={content.posts} listings={view.listings} controls={controls} /> : null}
      {content.listings.length > 0 ? <ListingsSection listings={content.listings} controls={controls} onOpen={onOpen} /> : null}
    </>
  )
}

/**
 * The showcase to be judged. A new one is shown as a whole, as its visitors will see it. In a published one with something new only that is
 * to be judged, so it comes first and the rest of the showcase after it (ADR 0061).
 */
function ReviewBody({ view, controls }: { view: AdminCreatorView; controls: ControlsProps }) {
  const { profile, calculator } = view
  const [shown, setShown] = useState<{ items: ViewerItem[]; index: number } | null>(null)
  const open = (items: ViewerItem[], index: number) => setShown({ items, index })
  const newFirst = mainDecisionOf(view) === "content"
  const { waiting, decided } = splitForReview(view)
  const header = <CreatorProfileHeader creator={previewOf(profile, view.portfolioItems.filter((work) => work.reviewStatus === "APPROVED").length)} />
  const price = calculator ? <CalculatorSection calculator={calculator} published={profile.status === "PUBLISHED"} /> : null
  return (
    <>
      <ImageViewer
        items={shown?.items ?? []}
        index={shown?.index ?? null}
        onIndexChange={(index) => setShown((current) => (current && index !== null ? { ...current, index } : null))}
        noun="Фото"
      />
      {newFirst ? (
        <>
          <section aria-label="Ждёт решения" className="flex flex-col gap-8 rounded-xl border border-amber-500/60 p-4">
            <h2 className="text-2xl font-semibold">Ждёт решения</h2>
            {profile.pendingAvatar ? <AvatarSection profile={profile} controls={controls} /> : null}
            <ContentSections content={waiting} view={view} controls={controls} onOpen={open} />
          </section>
          <h2 className="text-2xl font-semibold">Остальная витрина</h2>
          {header}
          {price}
          <ContentSections content={decided} view={view} controls={controls} onOpen={open} />
        </>
      ) : (
        <>
          {header}
          <AvatarSection profile={profile} controls={controls} />
          {price}
          <ContentSections content={view} view={view} controls={controls} onOpen={open} />
        </>
      )}
    </>
  )
}

/** The showcase to go on with after the one decided; the queue itself when nothing else waits in it or it cannot be read. */
async function pageAfter(queue: ModerationQueueState, decidedId: string): Promise<{ path: string; href: string }> {
  const page = await unwrap(api.GET("/v1/admin/moderation/queue", { params: { query: { state: queue, limit: 2 } } })).catch(() => null)
  const next = page ? nextInQueue(page.items, decidedId) : undefined
  return next ? { path: `/admin/moderation/${next.creatorId}`, href: reviewHref(next.creatorId, queue) } : { path: "/admin/moderation", href: queueHref(queue) }
}

interface MoreActionsProps {
  view: AdminCreatorView
  busy: boolean
  act(decision: () => Promise<unknown>): void
  ask(dialog: Dialog): void
}

/** What is not the decision on the showcase: the mark "Проверен" and the suspensions (ADR 0042). */
function MoreActions({ view: { profile, owner }, busy, act, ask }: MoreActionsProps) {
  const showcase = { params: { path: { id: profile.id } } }
  const account = { params: { path: { id: owner.id } } }
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" disabled={busy}>
          Ещё
          <ChevronDown aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuItem onSelect={() => act(() => unwrap(api.PUT("/v1/admin/creators/{id}/verified", { ...showcase, body: { verified: !profile.verified } })))}>
          {profile.verified ? "Снять отметку «Проверен»" : "Отметить как проверенного"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {profile.suspensionReasons.includes("ADMIN") ? (
          <DropdownMenuItem onSelect={() => act(() => unwrap(api.POST("/v1/admin/creators/{id}/unsuspend", showcase)))}>
            Снять приостановку витрины
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem variant="destructive" onSelect={() => ask({ kind: "suspend" })}>
            Приостановить витрину…
          </DropdownMenuItem>
        )}
        {owner.status === "SUSPENDED" ? (
          <DropdownMenuItem onSelect={() => act(() => unwrap(api.POST("/v1/admin/users/{id}/unsuspend", account)))}>
            Снять приостановку аккаунта
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem variant="destructive" disabled={owner.status === "DELETED"} onSelect={() => ask({ kind: "suspend-user" })}>
            Приостановить аккаунт…
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function Review({ view, queue }: { view: AdminCreatorView; queue: ModerationQueueState }) {
  const { profile, owner, revision } = view
  const id = profile.id
  const name = profile.displayName ?? "Без названия"
  const router = useRouter()
  const leaveNotice = useDecisionNotice()
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const main = mainDecisionOf(view)
  const path = { params: { path: { id } } }

  /** The decision on the whole showcase is made: opens the next one of the queue and says there what happened to this one. */
  const goOn = async (text: string) => {
    const next = await pageAfter(queue, id)
    leaveNotice({ text, href: reviewHref(id, queue), shownAt: next.path })
    router.push(next.href)
  }

  /** Runs a decision that needs no reason; the page and the queues are read again after it. */
  const act = async (decision: () => Promise<unknown>) => {
    setBusy(true)
    setFailure(null)
    try {
      await decision()
      await refreshAdmin()
    } catch (error) {
      setFailure(errorTextOf(error))
      // The creator has changed the showcase meanwhile: the moderator gets to see how it is now before they decide again.
      if (error instanceof ApiError && error.code === "CONTENT_CHANGED") await refreshAdmin()
    } finally {
      setBusy(false)
    }
  }

  const approve = (text: string, decision: () => Promise<unknown>) =>
    act(async () => {
      await decision()
      await goOn(text)
    })

  /**
   * Without a list everything that waits is approved, and the edited text counts as seen. The revision of the card says what was on the
   * screen: what the creator has added or changed since is not approved unseen (ADR 0050).
   */
  const approveContent = (items?: ContentRef[]) =>
    expectOk(api.POST("/v1/admin/creators/{id}/content/approve", { ...path, body: { revision, ...(items ? { items } : {}) } }))

  const confirm = async (reason: string) => {
    if (dialog === null) return
    switch (dialog.kind) {
      case "reject":
        await unwrap(api.POST("/v1/admin/creators/{id}/reject", { ...path, body: { reason } }))
        await goOn(`Витрина «${name}» отклонена.`)
        break
      case "suspend":
        await unwrap(api.POST("/v1/admin/creators/{id}/suspend", { ...path, body: { reason } }))
        break
      case "suspend-user":
        await unwrap(api.POST("/v1/admin/users/{id}/suspend", { params: { path: { id: owner.id } }, body: { reason } }))
        break
      case "reject-content":
        await expectOk(api.POST("/v1/admin/creators/{id}/content/reject", { ...path, body: { items: [dialog.ref], reason } }))
        break
    }
    await refreshAdmin()
  }

  const dialogText = {
    reject: { title: "Отклонить витрину", description: "Причину увидит мастер. После правок он сможет отправить витрину снова.", label: "Отклонить" },
    suspend: { title: "Приостановить витрину", description: "Витрина исчезнет из каталога. Причину увидит мастер: в письме и в кабинете.", label: "Приостановить" },
    "suspend-user": { title: "Приостановить аккаунт", description: "Владелец не сможет войти, витрина будет скрыта. Причину он получит письмом.", label: "Приостановить" },
    "reject-content": { title: "Отклонить материал", description: "Причину увидит мастер.", label: "Отклонить" },
  }

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3 rounded-xl border border-border p-4">
        <div className="flex flex-wrap items-center gap-3">
          <ShowcaseStatusBadge status={profile.status} />
          {profile.verified ? <VerifiedBadge /> : null}
          {profile.changedSinceReview ? <Badge variant="outline">Текст изменён после проверки</Badge> : null}
          {profile.status === "PUBLISHED" ? (
            <Link href={`/creators/${id}`} className="text-sm underline underline-offset-4">
              Открыть публичную страницу
            </Link>
          ) : null}
        </div>
        <p className="text-sm text-muted-foreground">
          Владелец: {owner.name}, {owner.email} ({ACCOUNT_STATUS_LABELS[owner.status]})
        </p>
        {profile.suspensionReasons.map((reason) => (
          <FormAlert key={reason} tone="info" message={suspensionText(reason, profile.suspensionNote)} />
        ))}
        {profile.rejectionReason ? <FormAlert tone="info" message={`Причина отказа: ${profile.rejectionReason}`} /> : null}
        {view.quickFeedback ? (
          <FormAlert tone="info" message={`${quickReviewsText(view.quickFeedback)} Проверьте, настоящие ли это покупатели.`} />
        ) : null}
        {failure ? <FormAlert message={failure} /> : null}
        <div className="flex flex-wrap items-center gap-2">
          {main === "showcase" ? (
            <>
              <Button disabled={busy} onClick={() => void approve(`Витрина «${name}» одобрена.`, () => unwrap(api.POST("/v1/admin/creators/{id}/approve", { ...path, body: { revision } })))}>
                Одобрить витрину
              </Button>
              <Button variant="destructive" disabled={busy} onClick={() => setDialog({ kind: "reject" })}>
                Отклонить…
              </Button>
            </>
          ) : null}
          {main === "content" ? (
            <Button disabled={busy} onClick={() => void approve(`Материалы витрины «${name}» одобрены.`, () => approveContent())}>
              Одобрить всё ожидающее ({pendingRefsOf(view).length})
            </Button>
          ) : null}
          {main === "text" ? (
            <Button disabled={busy} onClick={() => void approve(`Текст витрины «${name}» проверен.`, () => approveContent())}>
              Текст в порядке
            </Button>
          ) : null}
          <MoreActions view={view} busy={busy} act={(decision) => void act(decision)} ask={setDialog} />
        </div>
      </section>
      {owner.status === "DELETED" ? null : (
        <section aria-labelledby="decisions" className="flex flex-col gap-3 rounded-xl border border-border p-4">
          <h2 id="decisions" className="font-semibold">
            Что решали раньше
          </h2>
          <DecisionHistory userId={owner.id} />
        </section>
      )}
      <ReviewBody
        view={view}
        controls={{
          busy,
          approveContent: (ref) => void act(() => approveContent([ref])),
          rejectContent: (ref) => setDialog({ kind: "reject-content", ref }),
        }}
      />
      <ReasonDialog
        open={dialog !== null}
        title={dialog ? dialogText[dialog.kind].title : ""}
        description={dialog ? dialogText[dialog.kind].description : ""}
        confirmLabel={dialog ? dialogText[dialog.kind].label : ""}
        onConfirm={confirm}
        onClose={() => setDialog(null)}
      />
    </div>
  )
}

/** The card of one showcase for the moderator: the preview as a visitor would see it, with what still waits for approval next to it. */
export function ModerationReview({ creatorId, queue }: { creatorId: string; queue?: ModerationQueueState }) {
  const { data, error, isLoading, mutate } = useGet(creatorKey(creatorId), () => api.GET("/v1/admin/creators/{id}", { params: { path: { id: creatorId } } }), {
    shouldRetryOnError: false,
    revalidateOnFocus: false,
  })
  if (error?.status === 403) return <NoAccess />
  if (error?.status === 404) return <FormAlert message="Витрина не найдена." />
  if (error) return <LoadFailure message={errorTextOf(error)} onRetry={() => mutate()} />
  if (isLoading || !data) return <p className="text-sm text-muted-foreground">Загружаем…</p>
  return <Review view={data} queue={queue ?? queueOf(data)} />
}
