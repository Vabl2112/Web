import type { components } from "@/lib/api/schema"
import { imageFileProblem } from "@/lib/media"
import { pluralRu, quoted } from "@/lib/format"

type Schemas = components["schemas"]
export type Post = Schemas["Post"]
export type MyPost = Schemas["MyPost"]
export type PostListing = Schemas["PostListing"]
export type SubscriptionState = Schemas["SubscriptionState"]

/** A post holds 1 to 10 photos, a text up to 2000 characters and up to 3 own listings (ADR 0025). */
export const MAX_POST_PHOTOS = 10
export const MAX_POST_TEXT = 2000
export const MAX_POST_LISTINGS = 3
/** How much of the text a card shows before "ещё". */
export const POST_PREVIEW_LENGTH = 140
/** How much of the text goes into the first message about a post. */
const POST_QUOTE_LENGTH = 60

/** What is wrong with the photos chosen for a new post; `null` when nothing is. */
export function postPhotosProblem(files: readonly { size: number; type: string }[]): string | null {
  if (files.length === 0) return "Добавьте хотя бы одно фото."
  if (files.length > MAX_POST_PHOTOS) return `Не больше ${MAX_POST_PHOTOS} фото в посте.`
  for (const file of files) {
    const problem = imageFileProblem(file)
    if (problem) return problem
  }
  return null
}

/** What is wrong with the text of a post; `null` when nothing is (the text may be empty). */
export function postTextProblem(text: string): string | null {
  return text.length > MAX_POST_TEXT ? `Текст длиннее ${MAX_POST_TEXT} символов.` : null
}

/** Ticks or unticks a listing of the post; a fourth one is not added. */
export function toggleListing(chosen: readonly string[], id: string): string[] {
  if (chosen.includes(id)) return chosen.filter((item) => item !== id)
  return chosen.length >= MAX_POST_LISTINGS ? [...chosen] : [...chosen, id]
}

/** The body of a new post or of a change: an empty text is no text. */
export function postInputOf(text: string, listingIds: readonly string[]): { text?: string; listingIds: string[] } {
  const trimmed = text.trim()
  return { ...(trimmed ? { text: trimmed } : {}), listingIds: [...listingIds] }
}

/** The beginning of a long text for a card, cut at a word, and whether anything was cut. */
export function previewOfText(text: string, length = POST_PREVIEW_LENGTH): { shown: string; cut: boolean } {
  if (text.length <= length) return { shown: text, cut: false }
  const head = text.slice(0, length)
  const space = head.lastIndexOf(" ")
  return { shown: `${(space > length / 2 ? head.slice(0, space) : head).trimEnd()}…`, cut: true }
}

/** The first message about a post starts with its beginning, as a message about a listing names the listing. */
export function postMessagePrefill(text: string | undefined): string {
  if (!text) return "Здравствуйте! Пишу по поводу вашего поста."
  return `Здравствуйте! Пишу по поводу вашего поста ${quoted(previewOfText(text.replace(/\s+/g, " "), POST_QUOTE_LENGTH).shown)}.`
}

export const subscribersText = (count: number) => `${count} ${pluralRu(count, ["подписчик", "подписчика", "подписчиков"])}`

/** One time zone for the days on the public pages: the server and the browser both write them and have to write the same day. */
export const SITE_TIME_ZONE = "Europe/Moscow"

/** The date of a post for a person: "4 декабря" this year, "4 декабря 2025 г." before. */
export function postDateText(iso: string, now: Date = new Date()): string {
  const date = new Date(iso)
  const yearOf = (day: Date) => day.toLocaleDateString("ru-RU", { year: "numeric", timeZone: SITE_TIME_ZONE })
  return date.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    ...(yearOf(date) === yearOf(now) ? {} : { year: "numeric" }),
    timeZone: SITE_TIME_ZONE,
  })
}
