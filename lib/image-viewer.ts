/** How far a finger moves sideways before the swipe turns the picture of the viewer (ADR 0035). */
export const SWIPE_PX = 50

/** The counter of the viewer: «3 из 12», with «+» while more pictures can still be loaded after the last one. */
export function viewerCounter(index: number, count: number, hasMore: boolean): string {
  return `${index + 1} из ${count}${hasMore ? "+" : ""}`
}

/**
 * Where a swipe turns the picture: 1 to the next one for a finger that went left, -1 to the previous one for a finger that went right,
 * 0 for a short or mostly vertical move (a scroll, a tap).
 */
export function swipeStep(dx: number, dy: number): -1 | 0 | 1 {
  if (Math.abs(dx) <= SWIPE_PX || Math.abs(dx) <= Math.abs(dy)) return 0
  return dx < 0 ? 1 : -1
}
