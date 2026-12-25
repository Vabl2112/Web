import type { components } from "@/lib/api/schema"

type Schemas = components["schemas"]
export type ComplaintTargetKind = Schemas["ComplaintTargetKind"]
export type ComplaintReason = Schemas["ComplaintReason"]
export type ComplaintState = Schemas["ComplaintState"]
export type ComplaintStatus = Schemas["ComplaintStatus"]
export type AdminComplaint = Schemas["AdminComplaint"]
export type ComplaintInput = Schemas["ComplaintInput"]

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
 * Where the administrator looks at the target: the showcase, the listing, the showcase that holds the post, or the request of the board
 * with the button that takes it down (ADR 0047); a conversation stays closed.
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
    default:
      return null
  }
}
