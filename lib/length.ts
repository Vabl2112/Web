const NEAR = 0.9
const number = new Intl.NumberFormat("ru-RU")

/** The line under a field with a limit: how much is left near the end, how much is too many past it, nothing before. */
export function lengthNote(length: number, limit: number): string | null {
  if (length > limit) return `Лишних знаков: ${number.format(length - limit)}. Помещается ${number.format(limit)}.`
  if (length >= limit * NEAR) return `Осталось знаков: ${number.format(limit - length)}.`
  return null
}
