import type { Features } from "@/lib/features"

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
