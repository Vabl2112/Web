import { describe, expect, it } from "vitest"
import { isLabelled, ticksOf } from "./bar-scale"

describe("ticksOf", () => {
  it("covers the largest number with round whole steps, four at most", () => {
    expect(ticksOf(0)).toEqual([0, 1])
    expect(ticksOf(1)).toEqual([0, 1])
    expect(ticksOf(3)).toEqual([0, 1, 2, 3])
    expect(ticksOf(7)).toEqual([0, 2, 4, 6, 8])
    expect(ticksOf(40)).toEqual([0, 10, 20, 30, 40])
    expect(ticksOf(41)).toEqual([0, 20, 40, 60])
    expect(ticksOf(1234)).toEqual([0, 500, 1000, 1500])
    for (let top = 0; top < 3000; top += 1) {
      const ticks = ticksOf(top)
      expect(ticks.length).toBeLessThanOrEqual(5)
      expect(ticks.at(-1)).toBeGreaterThanOrEqual(top)
    }
  })
})

describe("isLabelled", () => {
  it("keeps the last label and as many others as fit", () => {
    const shown = (count: number, room: number) => Array.from({ length: count }, (_, at) => at).filter((at) => isLabelled(at, count, room))
    expect(shown(4, 6)).toEqual([0, 1, 2, 3])
    expect(shown(12, 6)).toEqual([1, 3, 5, 7, 9, 11])
    expect(shown(52, 6)).toEqual([6, 15, 24, 33, 42, 51])
  })
})
