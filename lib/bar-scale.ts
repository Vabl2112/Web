/** The lines of the scale of a chart: whole round numbers from 0 to one that is not below [top], four steps at most. */
export function ticksOf(top: number): number[] {
  const most = Math.max(1, Math.ceil(top))
  const rough = most / 4
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = Math.max(1, [1, 2, 5, 10].map((part) => part * power).find((size) => size >= rough) ?? 1)
  return Array.from({ length: Math.ceil(most / step) + 1 }, (_, index) => index * step)
}

/** Which of [count] labels under the bars are drawn when only [room] of them fit: every n-th one, counted from the last. */
export function isLabelled(index: number, count: number, room: number): boolean {
  return (count - 1 - index) % Math.max(1, Math.ceil(count / room)) === 0
}
