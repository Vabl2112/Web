import type { components } from "@/lib/api/schema"
import { type OrderEvent, STATE_LABELS as ORDER_STATE_LABELS } from "@/lib/orders"

type Schemas = components["schemas"]
export type ComplaintTargetKind = Schemas["ComplaintTargetKind"]
export type ComplaintReason = Schemas["ComplaintReason"]
export type ComplaintState = Schemas["ComplaintState"]
export type ComplaintStatus = Schemas["ComplaintStatus"]
export type AdminComplaint = Schemas["AdminComplaint"]
export type ComplaintInput = Schemas["ComplaintInput"]
export type AdminOrder = Schemas["AdminOrder"]

/** The details of a complaint are up to 1000 characters, the note of a decision up to 500 (ADR 0028). */
export const MAX_COMPLAINT_TEXT = 1000
export const MAX_RESOLUTION_NOTE = 500

export const COMPLAINT_REASONS: readonly ComplaintReason[] = ["SPAM", "FRAUD", "PROHIBITED", "OFFENSIVE", "STOLEN_WORK", "OTHER"]

export const REASON_LABELS: Record<ComplaintReason, string> = {
  SPAM: "Спам или реклама",
  FRAUD: "Мошенничество",
  PROHIBITED: "Запрещённые товары или услуги",
  OFFENSIVE: "Оскорбления или непристойное",
  STOLEN_WORK: "Чужие работы или фото",
  OTHER: "Другое",
}

export const TARGET_LABELS: Record<ComplaintTargetKind, string> = {
  CREATOR: "Витрина",
  LISTING: "Позиция",
  POST: "Пост",
  CONVERSATION: "Переписка",
  TENDER: "Заявка",
  FEEDBACK: "Отзыв",
}

export const COMPLAINT_STATES: readonly ComplaintState[] = ["OPEN", "RESOLVED"]

export const STATE_LABELS: Record<ComplaintState, string> = { OPEN: "Новые", RESOLVED: "Разобранные" }

export const STATUS_LABELS: Record<ComplaintStatus, string> = {
  OPEN: "Ждёт решения",
  DISMISSED: "Отклонена",
  ACTION_TAKEN: "Меры приняты",
}

/** The list from the address of the page; anything else is the open one. */
export function parseComplaintState(value: string | undefined): ComplaintState {
  return COMPLAINT_STATES.find((state) => state === value) ?? "OPEN"
}

/** What is wrong with the form before it is sent, or `null`: a reason must be chosen, and "Другое" needs a few words. */
export function complaintProblem(reason: ComplaintReason | null, text: string): string | null {
  if (reason === null) return "Выберите причину."
  if (reason === "OTHER" && !text.trim()) return "Опишите, что не так."
  if (text.length > MAX_COMPLAINT_TEXT) return `Подробности длиннее ${MAX_COMPLAINT_TEXT} символов.`
  return null
}

/** The body of the request: the text trimmed and only when there is one. */
export function complaintBody(targetKind: ComplaintTargetKind, targetId: string, reason: ComplaintReason, text: string): ComplaintInput {
  const details = text.trim()
  return { targetKind, targetId, reason, ...(details ? { text: details } : {}) }
}

/**
 * Where the administrator looks at the target: the showcase, the listing, the showcase that holds the post or the feedback, or the request
 * of the board with the button that takes it down (ADR 0047); a conversation stays closed.
 */
export function targetHref(complaint: Pick<AdminComplaint, "targetKind" | "targetId" | "creatorId">): string | null {
  switch (complaint.targetKind) {
    case "CREATOR":
      return `/creators/${complaint.targetId}`
    case "LISTING":
      return `/listings/${complaint.targetId}`
    case "POST":
      return complaint.creatorId ? `/creators/${complaint.creatorId}` : null
    case "TENDER":
      return `/cabinet/tenders/${complaint.targetId}`
    case "FEEDBACK":
      return complaint.creatorId ? `/creators/${complaint.creatorId}#feedback` : null
    default:
      return null
  }
}

/** Who took part in an order of the two people of a complaint, with the buyer first (ADR 0063). */
export function orderSidesOf(order: Pick<AdminOrder, "reporterRole">, complaint: Pick<AdminComplaint, "reporter" | "accused">): { buyer: string; master: string } {
  const accused = complaint.accused?.name ?? "аккаунт удалён"
  return order.reporterRole === "BUYER" ? { buyer: complaint.reporter.name, master: accused } : { buyer: accused, master: complaint.reporter.name }
}

const CLOSED_BY = { BUYER: "покупателем", CREATOR: "мастером", SYSTEM: "автоматически" } as const

/** The steps of an order for an administrator: when it was made, when the price was named and agreed to, and how it ended and why. */
export function adminOrderSteps(order: AdminOrder): OrderEvent[] {
  const steps: (OrderEvent | null)[] = [
    { label: "Создан", at: order.createdAt },
    order.proposedAt ? { label: "Мастер назвал цену", at: order.proposedAt } : null,
    order.acceptedAt ? { label: "В работе", at: order.acceptedAt } : null,
    order.readyAt ? { label: "Мастер отметил «Готово»", at: order.readyAt } : null,
    order.closedAt
      ? { label: `${ORDER_STATE_LABELS[order.state]}${order.closedBy ? ` ${CLOSED_BY[order.closedBy]}` : ""}`, at: order.closedAt, note: order.closeReason }
      : null,
  ]
  return steps.filter((step) => step !== null)
}
