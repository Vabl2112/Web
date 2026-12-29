import { ApiError, PHOTO_GONE, errorTextOf } from "@/lib/api/errors"
import type { components } from "@/lib/api/schema"
import { minorOfRubles } from "@/lib/cabinet"
import { formatPrice, pluralRu } from "@/lib/format"
import { formatOrderDate, requiredPrice } from "@/lib/orders"

type Schemas = components["schemas"]
export type Tender = Schemas["Tender"]
export type TenderState = Schemas["TenderState"]
export type TenderListState = Schemas["TenderListState"]
export type TenderInput = Schemas["TenderInput"]
export type Bid = Schemas["Bid"]
export type BidInput = Schemas["BidInput"]

/** The limits of a request and of an answer to it (ADR 0047). */
export const MAX_TENDER_TITLE = 100
export const MAX_TENDER_TEXT = 1500
export const MAX_TENDER_PHOTOS = 5
export const MAX_BID_TEXT = 1000
/** The API takes no price above a billion rubles. */
const MAX_PRICE_MINOR = 100_000_000_000
export const TENDER_PAGE = 20

export const TENDER_STATE_LABELS: Record<TenderState, string> = {
  OPEN: "Открыта",
  CHOSEN: "Мастер выбран",
  CLOSED: "Закрыта",
  EXPIRED: "Срок истёк",
  REMOVED: "Снята",
}

/** The lists of the page "Биржа": the open requests of other people, those the master has answered, and the person's own. */
export type TenderView = "BOARD" | "ANSWERED" | "MINE"

const VIEW_PARAMS: Record<TenderView, string> = { BOARD: "board", ANSWERED: "answered", MINE: "mine" }
export const TENDER_VIEW_TABS: Record<TenderView, string> = { BOARD: "Заявки", ANSWERED: "Мои отклики", MINE: "Мои заявки" }
export const TENDER_LIST_TABS: Record<TenderListState, string> = { OPEN: "Открытые", CLOSED: "Завершённые" }

export const TENDERS_PATH = "/cabinet/tenders"

/** The list from the address of the page: a master lands on the board, and a person without a showcase has only their own requests. */
export function parseTenderView(value: string | undefined, isCreator: boolean): TenderView {
  if (!isCreator) return "MINE"
  return (Object.keys(VIEW_PARAMS) as TenderView[]).find((view) => VIEW_PARAMS[view] === value) ?? "BOARD"
}

export function parseTenderListState(value: string | undefined): TenderListState {
  return value === "CLOSED" ? "CLOSED" : "OPEN"
}

export function tendersHref(view: TenderView, state: TenderListState = "OPEN"): string {
  if (view === "BOARD") return TENDERS_PATH
  return `${TENDERS_PATH}?view=${VIEW_PARAMS[view]}${view === "MINE" && state === "CLOSED" ? "&state=CLOSED" : ""}`
}

/** "2 отклика", or that nobody has answered yet. */
export function bidCountText(count: number): string {
  return count === 0 ? "Откликов пока нет" : `${count} ${pluralRu(count, ["отклик", "отклика", "откликов"])}`
}

/** What the buyer asks for in one line: the category, the city, the budget and the wished date. */
export function tenderTermsOf(tender: Pick<Tender, "title" | "category" | "city" | "budgetMinor" | "currency" | "wantedBy">): string[] {
  // Without its title it is a request taken down, and its terms are gone with it: "any city" would be untrue.
  if (!tender.title) return [tender.category.name]
  return [
    tender.category.name,
    tender.city?.name ?? "Любой город",
    tender.budgetMinor === undefined ? "Бюджет не указан" : `Бюджет до ${formatPrice(tender.budgetMinor, tender.currency)}`,
    ...(tender.wantedBy ? [`Желательно к ${formatOrderDate(tender.wantedBy)}`] : []),
  ]
}

/** The price and the date of an answer in one line. */
export function bidTermsOf(bid: Pick<Bid, "priceMinor" | "currency" | "dueDate">): string[] {
  return [formatPrice(bid.priceMinor, bid.currency), ...(bid.dueDate ? [`срок ${formatOrderDate(bid.dueDate)}`] : [])]
}

/** A request that an administrator has taken down comes without its title and text to the masters who answered it (ADR 0050). */
export function titleOf(tender: Pick<Tender, "title">): string {
  return tender.title || "Заявка снята"
}

/** How the request stands for the person who looks at it; `null` when there is nothing to add to its state. */
export function outcomeText(tender: Pick<Tender, "state" | "mine" | "myBid" | "closeReason" | "canReopen">): string | null {
  switch (tender.state) {
    case "OPEN":
      return !tender.mine && tender.myBid ? `Вы откликнулись: ${bidTermsOf(tender.myBid).join(", ")}` : null
    case "CHOSEN":
      if (tender.canReopen) return "Заказ по заявке отменён. Откройте её снова: прежние отклики на месте, и ответят новые мастера."
      if (tender.mine) return "Вы выбрали мастера, по заявке есть заказ."
      if (!tender.myBid) return null
      return tender.myBid.chosen ? "Покупатель выбрал вас." : "Покупатель выбрал другого мастера."
    case "CLOSED":
      return tender.mine ? "Вы закрыли заявку." : "Покупатель закрыл заявку."
    case "EXPIRED":
      return "За 30 дней мастера не выбрали, и заявка закрылась."
    default:
      return tender.closeReason ? `Администратор снял заявку. Причина: ${tender.closeReason}` : "Администратор снял заявку."
  }
}

/** The words of the bell for the requests with an answer to choose from; `null` when there are none. */
export function tenderNotice(count: number): string | null {
  return count > 0 ? `Есть отклики на ваши заявки: ${count}` : null
}

/** The day of today as the API sees it: it compares the dates in UTC. */
export function todayText(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10)
}

export interface TenderForm {
  title: string
  text: string
  categoryId: string
  budget: string
  wantedBy: string
}

export type FormErrors<T> = Partial<Record<keyof T, string>>
type Checked<T, Form> = { input: T } | { errors: FormErrors<Form> }

/** What is wrong with a line or a text that must be there, or `undefined`. */
function textProblem(value: string, max: number, empty: string): string | undefined {
  if (!value.trim()) return empty
  return value.trim().length > max ? `Не длиннее ${max} символов.` : undefined
}

const dateProblem = (value: string, today: string) => (value !== "" && value < today ? "Эта дата уже прошла." : undefined)

/** The errors that are there; `undefined` when every field is right. */
function errorsOf<Form>(errors: FormErrors<Form>): FormErrors<Form> | undefined {
  const found = Object.entries(errors).filter(([, problem]) => problem !== undefined)
  return found.length === 0 ? undefined : (Object.fromEntries(found) as FormErrors<Form>)
}

/** The body of a new request from its form, or what is wrong with every field. */
export function checkTender(form: TenderForm, cityId: string | undefined, photoMediaIds: string[], today = todayText()): Checked<TenderInput, TenderForm> {
  const budget = minorOfRubles(form.budget)
  const errors = errorsOf<TenderForm>({
    title: textProblem(form.title, MAX_TENDER_TITLE, "Напишите, что вам нужно."),
    text: textProblem(form.text, MAX_TENDER_TEXT, "Опишите задачу."),
    categoryId: form.categoryId === "" ? "Выберите категорию." : undefined,
    budget:
      budget === null
        ? "Бюджет — число рублей, например 15000."
        : budget !== undefined && budget > MAX_PRICE_MINOR
          ? "Слишком большая сумма."
          : undefined,
    wantedBy: dateProblem(form.wantedBy, today),
  })
  if (errors) return { errors }
  return {
    input: {
      title: form.title.trim(),
      text: form.text.trim(),
      categoryId: form.categoryId,
      ...(cityId ? { cityId } : {}),
      ...(typeof budget === "number" ? { budgetMinor: budget } : {}),
      ...(form.wantedBy ? { wantedBy: form.wantedBy } : {}),
      ...(photoMediaIds.length > 0 ? { photoMediaIds } : {}),
    },
  }
}

export interface BidForm {
  price: string
  dueDate: string
  text: string
}

/** The body of an answer from its form, or what is wrong with every field. */
export function checkBid(form: BidForm, today = todayText()): Checked<BidInput, BidForm> {
  const price = requiredPrice(form.price)
  const errors = errorsOf<BidForm>({
    price: "problem" in price ? price.problem : price.minor > MAX_PRICE_MINOR ? "Слишком большая сумма." : undefined,
    dueDate: dateProblem(form.dueDate, today),
    text: textProblem(form.text, MAX_BID_TEXT, "Напишите покупателю пару слов: что входит в цену, что вы уже делали похожего."),
  })
  if (errors || "problem" in price) return { errors: errors ?? {} }
  return { input: { priceMinor: price.minor, text: form.text.trim(), ...(form.dueDate ? { dueDate: form.dueDate } : {}) } }
}

/** The text of a refusal; the codes that mean something else elsewhere get the words of the board. */
export function tenderErrorText(error: unknown, action: "publish" | "answer" | "other" = "other"): string {
  if (error instanceof ApiError) {
    if (error.code === "OWN_TARGET") return "Это ваша заявка."
    if (error.code === "NOT_FOUND" && action === "publish") return PHOTO_GONE
    if (error.code === "RATE_LIMITED" && action === "publish") return "Сегодня уже 5 заявок. Новую можно будет разместить позже."
    if (error.code === "RATE_LIMITED" && action === "answer") return "Сегодня уже 50 откликов. Новый можно будет отправить позже."
  }
  return errorTextOf(error)
}
