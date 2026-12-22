import type { components } from "@/lib/api/schema"

export type AdminSwitch = components["schemas"]["AdminSwitch"]

interface SwitchTexts {
  label: string
  /** What the feature gives while it is on. */
  about: string
  /** What people lose when it is switched off, and what stays. */
  off: string
  /** What the server lacks when the feature is not ready. */
  missing: string
}

const NOT_READY = "На сервере не хватает настроек для этой функции, поэтому включить её нельзя."

export const SWITCH_TEXTS: Record<AdminSwitch["name"], SwitchTexts> = {
  MESSAGING: {
    label: "Сообщения",
    about: "Покупатели и мастера переписываются на сайте.",
    off: "Кнопка «Написать» и все диалоги сразу пропадут у всех. Переписка сохранится и вернётся, когда вы включите сообщения снова.",
    missing: NOT_READY,
  },
  ORDERS: {
    label: "Заказы",
    about: "Покупатель просит о заказе, мастер принимает его и ведёт до готовности. Отзыв оставляют после принятого заказа.",
    off: "Кнопка «Заказать» и все заказы сразу пропадут у всех. Заказы сохранятся, их сроки остановятся и начнутся заново, когда вы включите заказы снова. Оставить отзыв можно будет после ответа мастера в переписке.",
    missing: NOT_READY,
  },
  SITE_FEEDBACK: {
    label: "Кнопка «Отзыв о бете»",
    about: "Любой посетитель пишет команде с любой страницы, отзыв приходит на почту.",
    off: "Кнопка сразу пропадёт со всех страниц. Отправленные отзывы останутся в почте.",
    missing: "На сервере не указана почта для отзывов (EGG_FEEDBACK_RECIPIENT), поэтому включить кнопку нельзя.",
  },
}
