import type { components } from "@/lib/api/schema"

type Schemas = components["schemas"]
export type AdminUser = Schemas["AdminUser"]
export type AccountStatus = Schemas["AccountStatus"]

export const PEOPLE_PAGE = 30
/** The API refuses a shorter query. */
export const MIN_PEOPLE_QUERY = 2
export const MAX_PEOPLE_QUERY = 100

export const ACCOUNT_STATUS_LABELS: Record<AccountStatus, string> = { ACTIVE: "Активен", SUSPENDED: "Приостановлен", DELETED: "Удалён" }

/** What is searched for; nothing until the text is long enough, then the list is that of the newest accounts. */
export function peopleQueryOf(text: string): string | undefined {
  const query = text.trim()
  return query.length < MIN_PEOPLE_QUERY ? undefined : query
}

/** Why the list does not follow what is typed; nothing when it does. */
export function tooShortText(text: string): string | null {
  const { length } = text.trim()
  return length > 0 && length < MIN_PEOPLE_QUERY ? `Введите хотя бы ${MIN_PEOPLE_QUERY} знака.` : null
}

/** Why the list is empty. */
export function nobodyText(query: string | undefined, suspendedOnly: boolean): string {
  if (query !== undefined) return suspendedOnly ? "Среди приостановленных никого не нашлось." : "Никого не нашлось. Проверьте почту или имя."
  return suspendedOnly ? "Приостановленных аккаунтов нет." : "Аккаунтов пока нет."
}
