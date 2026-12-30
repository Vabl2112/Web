import type { Features } from "@/lib/features"
import { SITE_TIME_ZONE } from "@/lib/format"

/** The answer of a master to a feedback is up to 1000 characters (ADR 0063). */
export const MAX_REPLY_TEXT = 1000

const DATE = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: SITE_TIME_ZONE })

/** The day of a feedback or of the answer to it, the same on the server and in the browser. */
export const feedbackDate = (iso: string) => DATE.format(new Date(iso))

/** What is wrong with an answer before it is sent, or `null`. */
export function replyProblem(text: string): string | null {
  if (!text.trim()) return "Напишите ответ."
  return text.trim().length > MAX_REPLY_TEXT ? `Ответ длиннее ${MAX_REPLY_TEXT} символов.` : null
}

type Contact = Pick<Features, "messaging" | "orders">

const NO_WAY = "Оставить новый отзыв сейчас нельзя: сообщения и заказы на сайте отключены."

/** For a guest: what feedback needs, and what the person signs in for; no `goal` when signing in would not help either. */
export function guestFeedbackHint({ messaging, orders }: Contact): { text: string; goal?: string } {
  if (orders) return { text: "Оставить отзыв можно после заказа у мастера.", goal: "чтобы заказать" }
  if (messaging) return { text: "Оставить отзыв можно после переписки с мастером.", goal: "чтобы написать ему" }
  return { text: NO_WAY }
}

/** For a signed-in person who has not dealt with the master yet: how to get there (AC-47, ADR 0029). */
export function noContactHint({ messaging, orders }: Contact): string {
  if (orders) {
    const where = messaging ? "нажмите «Заказать» на позиции или «Оформить заказ» в переписке" : "нажмите «Заказать» на позиции"
    return `Оставить отзыв можно после заказа, который мастер принял в работу: ${where}.`
  }
  if (messaging) return "Оставить отзыв можно после переписки с мастером: напишите ему, и когда он ответит, здесь появится форма."
  return NO_WAY
}
