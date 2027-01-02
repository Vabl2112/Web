"use client"

import { useEffect, useLayoutEffect, useRef } from "react"
import Link from "@/components/link"
import { ArrowLeft } from "lucide-react"
import { FormAlert } from "@/components/auth/form-alert"
import { NotForYou } from "@/components/auth/not-for-you"
import { ComplaintButton } from "@/components/complaint-button"
import { LoadFailure } from "@/components/load-failure"
import { MessageComposer } from "@/components/messaging/message-composer"
import { ChatOrders } from "@/components/orders/chat-orders"
import { PhotoTiles } from "@/components/photo-tiles"
import { PushOffer } from "@/components/push-offer"
import { Button } from "@/components/ui/button"
import { useEndReached } from "@/hooks/use-end-reached"
import { useSeenNotices } from "@/hooks/use-push"
import { expectOk, unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
import { type Message, type MessageContent, counterpartName, formatMessageMoment, lastIncomingSeqOf, removedPhotosText } from "@/lib/messaging"
import { refreshInbox, useConversation, useMessages } from "@/lib/messaging-hooks"
import { useToday } from "@/lib/use-now"
import { cn } from "@/lib/utils"

const NEAR_BOTTOM_PX = 240

/**
 * Tells the API that everything of the other side up to the newest message on the screen is read, once the conversation is on the
 * screen. The number goes with the call (`upToSeq`), so a message that arrives meanwhile stays unread until it is shown.
 */
function useMarkRead(conversationId: string, messages: Message[]) {
  const readUpTo = useRef(0)
  useEffect(() => {
    const markRead = () => {
      const newest = lastIncomingSeqOf(messages)
      if (newest <= readUpTo.current || document.visibilityState !== "visible") return
      const previous = readUpTo.current
      readUpTo.current = newest
      expectOk(api.POST("/v1/conversations/{id}/read", { params: { path: { id: conversationId } }, body: { upToSeq: newest } })).then(
        () => refreshInbox(),
        () => {
          readUpTo.current = previous
        },
      )
    }
    markRead()
    document.addEventListener("visibilitychange", markRead)
    return () => document.removeEventListener("visibilitychange", markRead)
  }, [conversationId, messages])
}

/** How far the top of the view stands from the end of the thread. */
const fromEndOf = (scroller: HTMLElement) => scroller.scrollHeight - scroller.scrollTop

/**
 * Keeps the newest message in view inside the scrolling box of the window: always for the first load and for the person's own message,
 * otherwise only when they are near the end. Earlier messages come above the ones on the screen, and those stay where they are. Returns
 * the ref for that box.
 */
function useThreadScroll(messages: Message[]) {
  const box = useRef<HTMLDivElement>(null)
  const seen = useRef<{ oldest: number; newest: number } | null>(null)
  const fromEnd = useRef(0)
  useLayoutEffect(() => {
    const scroller = box.current
    const [oldest, newest] = [messages[0], messages.at(-1)]
    if (scroller === null || oldest === undefined || newest === undefined) return
    const before = seen.current
    seen.current = { oldest: oldest.seq, newest: newest.seq }
    if (before !== null && oldest.seq < before.oldest) {
      scroller.scrollTop = scroller.scrollHeight - fromEnd.current
    } else if (newest.seq !== before?.newest) {
      const nearEnd = fromEndOf(scroller) - scroller.clientHeight <= NEAR_BOTTOM_PX
      if (before === null || newest.mine || nearEnd) scroller.scrollTop = scroller.scrollHeight
    }
    fromEnd.current = fromEndOf(scroller)
  }, [messages])
  // The box under the thread grows with the chosen photos and the window shrinks with the keyboard of a phone: whoever was at the end stays.
  useEffect(() => {
    const scroller = box.current
    if (scroller === null) return
    let height = scroller.clientHeight
    const observer = new ResizeObserver(() => {
      const wasNearEnd = fromEndOf(scroller) - height <= NEAR_BOTTOM_PX
      height = scroller.clientHeight
      if (wasNearEnd) scroller.scrollTop = scroller.scrollHeight
    })
    observer.observe(scroller)
    const onScroll = () => {
      fromEnd.current = fromEndOf(scroller)
    }
    scroller.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      observer.disconnect()
      scroller.removeEventListener("scroll", onScroll)
    }
  }, [])

  return box
}

/** The shapes a single photo may have in the bubble: a taller or a wider one is cut there and whole in the viewer. */
const TALLEST_PHOTO = 3 / 4
const WIDEST_PHOTO = 3

/** The photos of a message: one keeps its shape, several stand as squares in two columns (ADR 0052). */
function BubblePhotos({ photos }: { photos: NonNullable<Message["photos"]> }) {
  const [only, second] = photos
  const single = only !== undefined && second === undefined
  return (
    <PhotoTiles
      photos={photos}
      label="Фото в сообщении"
      sizes={single ? "240px" : "120px"}
      className={cn("my-1 w-60 max-w-full", single ? "grid-cols-1" : "grid-cols-2")}
      tileStyle={single ? { aspectRatio: Math.min(WIDEST_PHOTO, Math.max(only.width / only.height, TALLEST_PHOTO)) } : undefined}
    />
  )
}

function Bubble({ message, today, onNavigate }: { message: Message; today: Date; onNavigate(): void }) {
  return (
    <li className={cn("max-w-[80%] rounded-2xl px-4 py-2", message.mine ? "self-end bg-bubble text-bubble-foreground" : "self-start bg-muted")}>
      {message.listing ? (
        <Link href={`/listings/${message.listing.id}`} onClick={onNavigate} className="mb-1 block text-xs underline underline-offset-4">
          О позиции: {message.listing.title}
        </Link>
      ) : null}
      {message.photos ? <BubblePhotos photos={message.photos} /> : null}
      {message.removedPhotos ? <p className="text-sm italic opacity-70">{removedPhotosText(message.removedPhotos)}</p> : null}
      {message.text !== "" ? <p className="whitespace-pre-wrap">{message.text}</p> : null}
      <time dateTime={message.createdAt} className="mt-1 block text-xs opacity-70">
        {formatMessageMoment(message.createdAt, today)}
      </time>
    </li>
  )
}

interface ThreadProps {
  conversationId: string
  /** Back to the list of conversations. */
  onBack(): void
  /** A link of the thread leads to another page: the window gets out of the way. */
  onNavigate(): void
  /** The arrow back to the list; a wide window has the list beside the thread and leaves it out. */
  showBack?: boolean
}

function ThreadBody({ conversationId, onBack, onNavigate, showBack = true }: ThreadProps) {
  const { data: conversation, error: failed, mutate } = useConversation(conversationId)
  const { messages, status, paused, appendSent, hasEarlier, earlier, loadEarlier } = useMessages(conversationId, conversation?.lastSeq)
  useMarkRead(conversationId, messages)
  useSeenNotices(`chat-${conversationId}`)
  const today = useToday()
  const box = useThreadScroll(messages)
  const beginning = useEndReached<HTMLDivElement>(hasEarlier && !earlier.loading && earlier.failure === null, loadEarlier, "400px 0px", box)

  const send = async (content: MessageContent) => {
    const message = await unwrap(api.POST("/v1/conversations/{id}/messages", { params: { path: { id: conversationId } }, body: content }))
    appendSent(message)
    await refreshInbox()
  }

  const missing = status === "missing" || failed?.status === 404 || failed?.status === 400
  // A reading that failed on the return to the tab leaves the conversation as it was: a message may be half written.
  const error = conversation ? undefined : failed

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <header className={cn("flex min-h-14 items-center gap-1 border-b border-border py-1.5 pr-14", showBack ? "pl-1.5" : "pl-4")}>
        {showBack ? (
          <Button type="button" variant="ghost" size="icon" className="size-11" onClick={onBack} aria-label="Все диалоги">
            <ArrowLeft className="size-5" />
          </Button>
        ) : null}
        {conversation ? (
          <h2 className="min-w-0 text-lg font-semibold">
            {conversation.counterpart.creatorId ? (
              <Link href={`/creators/${conversation.counterpart.creatorId}`} onClick={onNavigate} className="block truncate underline-offset-4 hover:underline">
                {counterpartName(conversation.counterpart)}
              </Link>
            ) : (
              <span className="block truncate">{counterpartName(conversation.counterpart)}</span>
            )}
          </h2>
        ) : null}
        {conversation ? <ComplaintButton targetKind="CONVERSATION" targetId={conversationId} iconOnly className="ml-auto size-11 shrink-0" /> : null}
      </header>
      {conversation && !missing && !error ? <ChatOrders conversation={conversation} onNavigate={onNavigate} /> : null}
      <div ref={box} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-3 sm:p-4">
        {missing ? <NotForYou message="Диалог не найден." path={`/cabinet/messages/${conversationId}`} /> : null}
        {!missing && error ? <LoadFailure message={errorTextOf(error)} onRetry={() => mutate()} /> : null}
        {!missing && !error ? (
          <>
            {hasEarlier ? (
              <div ref={beginning} className="flex flex-col items-center gap-2">
                {earlier.failure ? <FormAlert message={earlier.failure} /> : null}
                <Button type="button" variant="outline" size="sm" className="pointer-coarse:h-11" disabled={earlier.loading} onClick={loadEarlier}>
                  {earlier.loading ? "Загружаем…" : "Показать раньше"}
                </Button>
              </div>
            ) : null}
            {conversation?.originListing && !hasEarlier ? (
              <p className="text-sm text-muted-foreground">
                Разговор начат с позиции{" "}
                <Link href={`/listings/${conversation.originListing.id}`} onClick={onNavigate} className="underline underline-offset-4">
                  {conversation.originListing.title}
                </Link>
              </p>
            ) : null}
            {status === "failed" ? <FormAlert message="Не удалось загрузить сообщения. Мы попробуем ещё раз." /> : null}
            {paused ? (
              <FormAlert tone="info" message="Автообновление остановлено из-за бездействия. Нажмите на окно или начните печатать, чтобы продолжить." />
            ) : null}
            {status === "loading" ? <p className="text-sm text-muted-foreground">Загружаем…</p> : null}
            {status === "ready" && messages.length === 0 ? <p className="text-sm text-muted-foreground">Сообщений пока нет.</p> : null}
            <ul aria-live={earlier.loading ? "off" : "polite"} aria-label="Переписка" className="flex flex-col gap-2">
              {messages.map((message) => (
                <Bubble key={message.id} message={message} today={today} onNavigate={onNavigate} />
              ))}
            </ul>
          </>
        ) : null}
      </div>
      {!missing && !error ? (
        <div className="border-t border-border p-2 sm:p-3">
          {conversation?.counterpart.deleted ? (
            <FormAlert tone="info" message="Собеседник удалил аккаунт. Писать ему больше нельзя, история переписки остаётся." />
          ) : (
            <>
              {conversation?.counterpart.suspended ? (
                <div className="mb-2">
                  <FormAlert tone="info" message="Аккаунт собеседника приостановлен администрацией. Пока это так, ответа не будет." />
                </div>
              ) : null}
              {messages.at(-1)?.mine && !conversation?.counterpart.suspended ? <PushOffer text="Сообщить, когда ответят?" className="mb-2" onNavigate={onNavigate} /> : null}
              <MessageComposer place={`chat:${conversationId}`} onSend={send} inline />
            </>
          )}
        </div>
      ) : null}
    </section>
  )
}

/** One conversation in the chat window: the messages (read by polling), and the box to answer. The key makes a new conversation start from nothing. */
export function ConversationThread(props: ThreadProps) {
  return <ThreadBody key={props.conversationId} {...props} />
}
