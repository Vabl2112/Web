import type { components } from "@/lib/api/schema"

type Schemas = components["schemas"]
export type AdminDecision = Schemas["AdminDecision"]
export type DecisionAction = Schemas["DecisionAction"]

/** How many decisions show at first, and how many the API gives at most. */
export const LATEST_DECISIONS = 3
export const MOST_DECISIONS = 50

const LABELS: Record<DecisionAction, string> = {
  APPROVE_CREATOR: "Витрина одобрена",
  REJECT_CREATOR: "Витрина отклонена",
  SUSPEND_CREATOR: "Витрина приостановлена",
  UNSUSPEND_CREATOR: "Приостановка витрины снята",
  VERIFY_CREATOR: "Поставлена отметка «Проверен»",
  UNVERIFY_CREATOR: "Снята отметка «Проверен»",
  APPROVE_CONTENT: "Материалы одобрены",
  REJECT_CONTENT: "Материал отклонён",
  SUSPEND_USER: "Аккаунт приостановлен",
  UNSUSPEND_USER: "Приостановка аккаунта снята",
  COMPLAINT_ACTION_TAKEN: "Жалоба на этого человека: меры приняты",
  COMPLAINT_DISMISSED: "Жалоба на этого человека: отклонена",
  REMOVE_TENDER: "Заявка снята с биржи",
  DELETE_FEEDBACK: "Отзыв удалён",
}

/** What was decided. The one thing in the history that a person does themselves is the name that costs the showcase its mark. */
export function decisionText({ action, own }: Pick<AdminDecision, "action" | "own">): string {
  return own && action === "UNVERIFY_CREATOR" ? "Отметка «Проверен» снята: мастер сменил название витрины" : LABELS[action]
}
