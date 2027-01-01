import type { components } from "@/lib/api/schema"
import { MAX_PRICE_MINOR, TOO_MUCH, minorOfRubles } from "@/lib/cabinet"
import { formatAverage, needsYear, pluralRu } from "@/lib/format"

type Schemas = components["schemas"]
export type Order = Schemas["Order"]
export type OrderState = Schemas["OrderState"]
export type OrderAction = Schemas["OrderAction"]
export type OrderListState = Schemas["OrderListState"]
export type OrderRole = Schemas["ConversationRole"]
export type OrderCounters = Schemas["OrderCounters"]

/** The wishes or terms of an order are up to 2000 characters, the reason of a refusal or a cancellation up to 500 (ADR 0029). */
export const MAX_ORDER_TEXT = 2000
export const MAX_ORDER_REASON = 500
/** The cabinet reads the orders by pages of this size; the strip of a chat shows the newest of the pair. */
export const ORDER_PAGE = 20

export const STATE_LABELS: Record<OrderState, string> = {
  REQUESTED: "Ждёт ответа",
  ACCEPTED: "В работе",
  READY: "Готов",
  COMPLETED: "Получен",
  DECLINED: "Отклонён",
  CANCELLED: "Отменён",
  EXPIRED: "Без ответа",
}

export const ROLE_TABS: Record<OrderRole, string> = { BUYER: "Мои покупки", CREATOR: "Мне заказали" }
export const LIST_TABS: Record<OrderListState, string> = { ACTIVE: "Активные", CLOSED: "Завершённые" }

/**
 * The short tips about buying and selling (ADR 0029): the platform only records the agreement. Shown on the form of an order and on its
 * card.
 */
export const ORDER_HINTS: readonly string[] = [
  "Об оплате и доставке покупатель и мастер договариваются напрямую: платформа деньги не принимает.",
  "Фиксируйте договорённость в заказе: цену, срок и что именно делается.",
  "Если что-то пошло не так, пожалуйтесь на переписку: администраторы посмотрят заказ и могут приостановить витрину или аккаунт. Вернуть деньги мы не можем.",
]

/** The words on the button of a step. The author of a waiting order withdraws it; an accepted order is cancelled. The master answers a request with a price, and the buyer agrees to it or not (ADR 0063). */
export function actionLabel(action: OrderAction, order: Pick<Order, "state" | "proposedAt"> & Partial<Pick<Order, "myRole">>): string {
  switch (action) {
    case "ACCEPT":
      if (order.myRole === "CREATOR") return "Назвать цену"
      return order.proposedAt ? "Согласиться" : "Принять"
    case "DECLINE":
      return order.proposedAt ? "Отказаться" : "Отклонить"
    case "MARK_READY":
      return "Готово"
    case "COMPLETE":
      return "Получено"
    default:
      return order.state === "REQUESTED" ? "Отозвать" : "Отменить"
  }
}

/**
 * What a step asks before it is sent: a price (and a date) to accept a request, a reason to refuse or to cancel, and only whether the
 * person means it for the two steps that cannot be taken back.
 */
export type StepForm = "none" | "price" | "reason" | "required-reason" | "confirm"

export function stepFormOf(action: OrderAction, order: Pick<Order, "state" | "initiator" | "myRole">): StepForm {
  if (action === "ACCEPT") return order.myRole === "CREATOR" && order.initiator === "BUYER" ? "price" : "none"
  if (action === "DECLINE") return "reason"
  if (action === "CANCEL") return order.state === "REQUESTED" ? "none" : "required-reason"
  return "confirm"
}

/** The price of the showcase the buyer has seen, for a ready product: at this price the order goes to work without asking the buyer again (ADR 0063). */
export function showcasePriceOf(order: Pick<Order, "listing">): number | undefined {
  return order.listing?.type === "READY_PRODUCT" ? order.listing.priceMinor : undefined
}

/** A day before today, which the API counts in UTC. */
export function hasPassed(day: string | undefined, today = new Date().toISOString().slice(0, 10)): boolean {
  return day !== undefined && day < today
}

/**
 * The date of the master has passed and the master has not said that the order is ready: both sides see it (ADR 0064). So they do while the
 * terms still wait for an answer: nobody should agree to a date that is behind (ADR 0068).
 */
export function isOverdue(order: Pick<Order, "state" | "dueDate">, today?: string): boolean {
  return (order.state === "ACCEPTED" || order.state === "REQUESTED") && hasPassed(order.dueDate, today)
}

/** The buyer has the order in hand and the showcase is still there: the time to rate the master and to order again (ADR 0064). */
export function mayOrderAgain(order: Pick<Order, "state" | "myRole" | "counterpart">): boolean {
  return order.state === "COMPLETED" && order.myRole === "BUYER" && order.counterpart.creatorId !== undefined
}

/** The role of the list from the address of the page: a master lands on what was ordered from them, a buyer on what they ordered. */
export function parseOrderRole(value: string | undefined, isCreator: boolean): OrderRole {
  if (value === "BUYER" || value === "CREATOR") return value
  return isCreator ? "CREATOR" : "BUYER"
}

/** The list of the cabinet with the orders of one side. */
export const orderListHref = (role: OrderRole, state: OrderListState = "ACTIVE") => `/cabinet/orders?role=${role}&state=${state}`

export function parseOrderListState(value: string | undefined): OrderListState {
  return value === "CLOSED" ? "CLOSED" : "ACTIVE"
}

/** What is wrong with the wishes or the terms before they are sent, or `null`. */
export function orderTextProblem(text: string): string | null {
  if (!text.trim()) return "Опишите, что нужно сделать."
  if (text.length > MAX_ORDER_TEXT) return `Текст длиннее ${MAX_ORDER_TEXT} символов.`
  return null
}

/** The price typed in rubles as kopecks, or the words of the problem: a price is required here (the master names it). */
export function requiredPrice(text: string): { minor: number } | { problem: string } {
  const minor = minorOfRubles(text)
  if (minor === undefined) return { problem: "Укажите цену." }
  if (minor === null) return { problem: "Цена — число рублей, например 1500 или 1500,50." }
  return minor > MAX_PRICE_MINOR ? { problem: TOO_MUCH } : { minor }
}

/** A date of the form as the API takes it (`YYYY-MM-DD`), or nothing for an empty field. */
export function dateOrNothing(value: string): string | undefined {
  return value.trim() === "" ? undefined : value
}

/** What is wrong with the reason before it is sent, or `null`. */
export function reasonProblem(reason: string, required: boolean): string | null {
  if (required && !reason.trim()) return "Укажите причину."
  if (reason.length > MAX_ORDER_REASON) return `Причина длиннее ${MAX_ORDER_REASON} символов.`
  return null
}

/** The body of a refusal or a cancellation: the reason trimmed and only when there is one. */
export function reasonBody(reason: string): { reason?: string } {
  const trimmed = reason.trim()
  return trimmed ? { reason: trimmed } : {}
}

const dayFormat = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
/** One for each time zone asked for; `undefined` is the one of the browser. */
const momentFormats = new Map<string | undefined, Intl.DateTimeFormat>()

function momentFormatOf(timeZone: string | undefined): Intl.DateTimeFormat {
  const known = momentFormats.get(timeZone)
  if (known) return known
  const made = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone })
  momentFormats.set(timeZone, made)
  return made
}

/** A calendar date of the contract (`2026-12-20`) in words, read as a date and not as a moment, so no time zone moves it. */
export function formatOrderDate(date: string): string {
  return dayFormat.format(new Date(`${date}T00:00:00Z`))
}

/**
 * The day and the hour of a moment. Its words are put together here: the server and the browsers have different versions of the same
 * dictionary, one says «25 декабря в 14:30» and another «25 декабря, 14:30», and a page has to say the same in both.
 */
export function formatOrderMoment(iso: string, timeZone?: string, now: Date = new Date()): string {
  const date = new Date(iso)
  const parts = momentFormatOf(timeZone).formatToParts(date)
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((found) => found.type === type)?.value ?? ""
  const year = needsYear(date, now) ? ` ${part("year")}` : ""
  return `${part("day")} ${part("month")}${year} в ${part("hour")}:${part("minute")}`
}

function closedBy(order: Pick<Order, "closedBy" | "myRole">): string {
  if (order.closedBy === "SYSTEM") return "автоматически"
  if (order.closedBy === undefined) return ""
  return order.closedBy === order.myRole ? "вами" : order.closedBy === "BUYER" ? "покупателем" : "мастером"
}

export interface OrderEvent {
  label: string
  at: string
  note?: string
}

/**
 * What an order is called on its own page: who started it, or that it comes from the board (ADR 0047). Once both sides have agreed it is
 * no request any more: «Запрос заказа» beside «Получен» contradicts itself (ADR 0078).
 */
export function orderTitleOf(order: Pick<Order, "initiator" | "tenderId" | "acceptedAt">): string {
  if (order.tenderId) return "Заказ по заявке"
  if (order.acceptedAt) return "Заказ"
  return order.initiator === "BUYER" ? "Запрос заказа" : "Предложение заказа"
}

/**
 * What the order is about, for a list: the listing, or the title of the request of the board, which is the first line of the text of such
 * an order (ADR 0047). [text] is what is left to say below it.
 */
export function orderSubjectOf(order: Pick<Order, "initiator" | "tenderId" | "acceptedAt" | "listing" | "text">): { title: string; text: string } {
  if (order.listing) return { title: order.listing.title, text: order.text }
  if (!order.tenderId) return { title: orderTitleOf(order), text: order.text }
  const [title, ...rest] = order.text.split("\n")
  return { title, text: rest.join("\n").trim() }
}

/** The history of an order from its moments: made, accepted, ready, and how it ended (by whom, and why). */
export function historyOf(order: Order): OrderEvent[] {
  // An order of the board starts accepted: the master named the terms and the buyer chose them, one event.
  const first = order.tenderId ? "Покупатель выбрал отклик мастера" : order.initiator === "BUYER" ? "Запрос покупателя" : "Предложение мастера"
  const events: OrderEvent[] = [{ label: first, at: order.createdAt }]
  if (order.proposedAt) events.push({ label: "Мастер назвал цену", at: order.proposedAt })
  if (order.acceptedAt && !order.tenderId) events.push({ label: order.proposedAt ? "Покупатель согласился, заказ в работе" : "Принят в работу", at: order.acceptedAt })
  if (order.readyAt) events.push({ label: "Мастер отметил «Готово»", at: order.readyAt })
  if (order.closedAt) {
    const who = closedBy(order)
    events.push({ label: `${STATE_LABELS[order.state]}${who ? ` ${who}` : ""}`, at: order.closedAt, note: order.closeReason })
  }
  return events
}

/** Whether the next step of the order is an answer of the caller: to a request or an offer, or that the work is received. */
export const waitsForMe = (order: Pick<Order, "actions">) => order.actions.includes("ACCEPT") || order.actions.includes("COMPLETE")

type OtherSide = { counterpart?: Pick<Order["counterpart"], "deleted" | "suspended"> }

/** Whether the person has done their part and the next news will come from the other side. */
export function waitsForOther(order: Pick<Order, "state" | "actions" | "myRole"> & OtherSide): boolean {
  if (waitsForMe(order) || order.counterpart?.deleted || order.counterpart?.suspended) return false
  return order.state === "REQUESTED" || (order.state === "ACCEPTED" && order.myRole === "BUYER") || (order.state === "READY" && order.myRole === "CREATOR")
}

/** Whether an order that [role] has started still waits for its answer: the API takes one such order of a side at a time (ADR 0077). */
export const hasStarted = (orders: readonly Pick<Order, "state" | "initiator">[], role: OrderRole) =>
  orders.some((order) => order.state === "REQUESTED" && order.initiator === role)

type WaitingOrder = Pick<Order, "state" | "actions" | "myRole" | "autoCloseAt" | "proposedAt"> & OtherSide

/** What becomes of an open order whose other side has deleted the account; the buyer can still say that the work is received. */
function goneText(order: WaitingOrder, timeZone?: string): string | null {
  if (!order.counterpart?.deleted) return null
  const gone = `${order.myRole === "BUYER" ? "Мастер" : "Покупатель"} удалил аккаунт`
  const byItself = order.autoCloseAt ? ` сам ${formatOrderMoment(order.autoCloseAt, timeZone)}` : ""
  if (order.state === "REQUESTED") return `${gone} и уже не ответит. ${byItself ? `Заказ закроется${byItself}.` : "Заказ можно отменить."}`
  if (order.state === "ACCEPTED") return `${gone}, написать ему больше нельзя. Заказ можно отменить.`
  return order.state === "READY" && order.myRole === "CREATOR" ? `${gone}. Заказ завершится${byItself}.` : null
}

/**
 * What becomes of an open order whose other side cannot sign in: the administration has suspended the account (ADR 0083). It may be lifted,
 * so the text speaks of now; the buyer can still say that the work is received.
 */
function suspendedText(order: WaitingOrder, timeZone?: string): string | null {
  if (!order.counterpart?.suspended) return null
  const silent = `Аккаунт ${order.myRole === "BUYER" ? "мастера" : "покупателя"} приостановлен администрацией, поэтому ответа сейчас не будет.`
  const byItself = order.autoCloseAt ? ` сам ${formatOrderMoment(order.autoCloseAt, timeZone)}` : ""
  if (order.state === "REQUESTED") return `${silent} ${byItself ? `Заказ закроется${byItself}.` : "Заказ можно отменить."}`
  if (order.state === "ACCEPTED") return `${silent} Заказ можно отменить.`
  return order.state === "READY" && order.myRole === "CREATOR" ? `${silent} Заказ завершится${byItself}.` : null
}

/** One line about what the order waits for now, from the caller's side; `null` for a closed order. */
export function waitingText(order: WaitingOrder, timeZone?: string): string | null {
  const gone = goneText(order, timeZone) ?? suspendedText(order, timeZone)
  if (gone) return gone
  const deadline = order.autoCloseAt ? ` до ${formatOrderMoment(order.autoCloseAt, timeZone)}` : ""
  switch (order.state) {
    case "REQUESTED":
      if (order.proposedAt) return order.myRole === "BUYER" ? `Мастер назвал цену. Ждёт вашего согласия${deadline}.` : `Ждёт согласия покупателя${deadline}.`
      return order.actions.includes("ACCEPT") ? `Ждёт вашего ответа${deadline}.` : `Ждёт ответа ${order.myRole === "BUYER" ? "мастера" : "покупателя"}${deadline}.`
    case "ACCEPTED":
      return order.myRole === "CREATOR" ? "Отметьте «Готово», когда работа будет сделана." : "Мастер работает над заказом."
    case "READY":
      return order.myRole === "BUYER"
        ? `Подтвердите получение. Без ответа заказ завершится сам${order.autoCloseAt ? ` ${formatOrderMoment(order.autoCloseAt, timeZone)}` : ""}.`
        : `Ждёт, когда покупатель подтвердит получение${deadline}.`
    default:
      return null
  }
}

/** Orders of one side that wait for the person, with the way to the list that has them. */
export interface WaitingOrders {
  role: OrderRole
  count: number
  title: string
  href: string
}

/**
 * The orders that wait for the person, by the side they are on: a master who buys as well has two lists, and each notice leads to its own
 * (ADR 0068). A side with nothing to do is left out.
 */
export function waitingOrdersOf(counters: OrderCounters | undefined): WaitingOrders[] {
  const bought = counters?.waitingAsBuyer ?? 0
  const sold = (counters?.waitingForMe ?? 0) - bought
  const sides: WaitingOrders[] = [
    { role: "CREATOR", count: sold, title: "Заказы покупателей ждут ответа", href: orderListHref("CREATOR") },
    { role: "BUYER", count: bought, title: "Ваши заказы ждут ответа", href: orderListHref("BUYER") },
  ]
  return sides.filter((side) => side.count > 0)
}

/** The stars of the buyer from all masters, for a master: "4,5 · 2 оценки", or that there are none yet. */
export function buyerRatingText(order: Pick<Order, "buyerRating">): string {
  const rating = order.buyerRating
  if (!rating) return "Оценок покупателя пока нет"
  return `Оценка покупателя: ${formatAverage(rating.average)} · ${rating.count} ${pluralRu(rating.count, ["оценка", "оценки", "оценок"])}`
}
