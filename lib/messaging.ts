import type { components } from "@/lib/api/schema"
import { needsYear } from "@/lib/format"

type Schemas = components["schemas"]
export type Conversation = Schemas["Conversation"]
export type Message = Schemas["Message"]
export type Participant = Schemas["Participant"]

/** The rhythm of the web client (AC-22, AC-23): an open conversation every 5 s ± 1 s, the badge every 30 s, a stop after 15 min idle. */
export const POLL_INTERVAL_MS = 5000
export const POLL_JITTER_MS = 1000
export const IDLE_LIMIT_MS = 15 * 60 * 1000
export const INBOX_INTERVAL_MS = 30_000
/** How many messages an opened conversation shows first, and how many each step back adds: one page of the API. */
export const MESSAGES_PAGE = 50
export const MAX_MESSAGE_LENGTH = 4000
export const MAX_MESSAGE_PHOTOS = 5

/** The messages we have plus the new ones, by `seq`: a message that comes twice (a poll after a send) is kept once, the order is by `seq`. */
export function mergeMessages(current: Message[], incoming: Message[]): Message[] {
  const bySeq = new Map<number, Message>()
  for (const message of [...current, ...incoming]) bySeq.set(message.seq, message)
  return [...bySeq.values()].sort((a, b) => a.seq - b.seq)
}

export function lastSeqOf(messages: Message[]): number {
  return messages.reduce((last, message) => Math.max(last, message.seq), 0)
}

/**
 * The number before the first message of the page that ends with [last]: the messages count 1, 2, 3 without a gap, so a conversation opens
 * at its end, and each step back takes the page before (ADR 0062). 0 is the beginning.
 */
export function pageStart(last: number): number {
  return Math.max(0, last - MESSAGES_PAGE)
}

/**
 * Where the cursor of the poll goes after the person's own message, stored under the number `sentSeq`, came back. Only the very next
 * number moves it. Any other number means that a message of the other side was stored in between: the cursor stays, so that the next poll
 * fetches it, and `gap` tells the caller to ask for it at once.
 */
export function cursorAfterSend(lastSeq: number, sentSeq: number): { cursor: number; gap: boolean } {
  return sentSeq === lastSeq + 1 ? { cursor: sentSeq, gap: false } : { cursor: lastSeq, gap: true }
}

/**
 * The first page of the conversations (read again every half minute) followed by the older pages that the person asked for. A conversation
 * that moved up to the first page meanwhile is in both: it is kept once, as the first page has it.
 */
export function withOlder(first: Conversation[], older: Conversation[]): Conversation[] {
  const seen = new Set(first.map((conversation) => conversation.id))
  return [...first, ...older.filter((conversation) => !seen.has(conversation.id))]
}

/** The newest message of the other side: everything up to it is read once the conversation is on the screen. */
export function lastIncomingSeqOf(messages: Message[]): number {
  return messages.reduce((last, message) => (message.mine ? last : Math.max(last, message.seq)), 0)
}

export function counterpartName(participant: Participant): string {
  if (participant.deleted) return "Удалённый пользователь"
  return participant.name ?? "Без имени"
}

/** What is wrong with a message before it is sent; `null` when nothing is. With photos it may have no text (ADR 0052). */
export function messageProblem(text: string, photos = 0): string | null {
  if (text.trim() === "" && photos === 0) return "Введите сообщение."
  if (text.length > MAX_MESSAGE_LENGTH) return `Сообщение длиннее ${MAX_MESSAGE_LENGTH} символов.`
  return null
}

/** What a person sends, as the API takes it: a part that is empty is left out. */
export interface MessageContent {
  text?: string
  photoMediaIds?: string[]
  /** The same for every attempt to send one message, so a message that did arrive is never doubled. */
  clientMessageId: string
}

export function messageContent(text: string, photoMediaIds: string[], clientMessageId: string): MessageContent {
  const words = text.trim()
  return { ...(words === "" ? {} : { text: words }), ...(photoMediaIds.length === 0 ? {} : { photoMediaIds }), clientMessageId }
}

/** What stands where photos were: they went with the account of the person who sent them. */
export function removedPhotosText(count: number): string {
  return count === 1 ? "Фото удалено" : `Фото удалены (${count})`
}

const SNIPPET_LENGTH = 90

/** The line of a message in the list of conversations: its beginning, or what it is when it has no words. */
export function messageSnippet({ text, photos = [], removedPhotos = 0 }: Pick<Message, "text" | "photos" | "removedPhotos">): string {
  if (text !== "") return text.length > SNIPPET_LENGTH ? `${text.slice(0, SNIPPET_LENGTH)}…` : text
  if (photos.length > 0) return photos.length === 1 ? "Фото" : `Фото (${photos.length})`
  return removedPhotosText(removedPhotos)
}

const hourOf = (date: Date, timeZone?: string) => new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit", timeZone }).format(date)

/** The day of a message, `null` for today; the year only where the day alone would mean another one. */
function earlierDayOf(date: Date, now: Date, timeZone?: string): string | null {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone })
  if (day.format(date) === day.format(now)) return null
  return new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", ...(needsYear(date, now) ? { year: "numeric" } : {}), timeZone }).format(date)
}

/** The time of a conversation in the list: only the hour for today, the day for an earlier one. */
export function formatMessageTime(iso: string, now: Date = new Date(), timeZone?: string): string {
  const date = new Date(iso)
  return earlierDayOf(date, now, timeZone) ?? hourOf(date, timeZone)
}

/** The time of a message in the conversation: always the hour, and the day before it for an earlier one. */
export function formatMessageMoment(iso: string, now: Date = new Date(), timeZone?: string): string {
  const date = new Date(iso)
  const day = earlierDayOf(date, now, timeZone)
  return day ? `${day}, ${hourOf(date, timeZone)}` : hourOf(date, timeZone)
}
