export const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value)

/** Whether two values of a form say the same: they are texts, numbers, lists and plain objects. */
const same = (one: unknown, other: unknown) => one === other || JSON.stringify(one) === JSON.stringify(other)

/**
 * What is stored [now] with what the person has changed in the form that began with [base] (ADR 0084). The API takes a listing, a showcase
 * or a post as a whole, so a form that stood open would take back what was changed meanwhile on the phone: a new price would silently
 * become the old one again. Field by field: what the person has touched is theirs, everything else stays as it is stored. A field is taken
 * as a whole, be it a list or a city.
 */
export function ownChangesOver<T>(base: T, typed: T, now: T): T {
  if (!isRecord(base) || !isRecord(typed) || !isRecord(now)) return same(base, typed) ? now : typed
  const fields = new Set([...Object.keys(now), ...Object.keys(typed)])
  return Object.fromEntries([...fields].map((field) => [field, same(base[field], typed[field]) ? now[field] : typed[field]])) as T
}

/** Whether the person has changed nothing: the form says what it began with. */
export function isUnchanged<T>(base: T, typed: T): boolean {
  return same(ownChangesOver(base, typed, base), base)
}
