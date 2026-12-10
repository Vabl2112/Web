import { describe, expect, it } from "vitest"
import { VIEWED_MAX, parseViewed, prunedViewed, withViewed } from "@/lib/viewed"

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`

describe("«Вы смотрели» (ADR 0032, level 2)", () => {
  it("reads only a list of ids", () => {
    expect(parseViewed(JSON.stringify([id(1), "nonsense", 3, id(2)]))).toEqual([id(1), id(2)])
    expect(parseViewed("{")).toEqual([])
    expect(parseViewed(JSON.stringify({ ids: [id(1)] }))).toEqual([])
    expect(parseViewed(null)).toEqual([])
  })

  it("puts the listing opened last first and keeps twenty", () => {
    expect(withViewed([id(1), id(2), id(3)], id(2))).toEqual([id(2), id(1), id(3)])
    const full = Array.from({ length: VIEWED_MAX }, (_, n) => id(n + 1))
    const next = withViewed(full, id(99))
    expect(next).toHaveLength(VIEWED_MAX)
    expect(next[0]).toBe(id(99))
    expect(next).not.toContain(id(VIEWED_MAX))
  })

  it("forgets the listings the API no longer shows", () => {
    // The second was not asked about (opened meanwhile, or the open one): it stays.
    expect(prunedViewed([id(1), id(2), id(3)], new Set([id(1), id(3)]), new Set([id(3)]))).toEqual([id(2), id(3)])
    expect(prunedViewed([id(1), id(2)], new Set([id(1), id(2)]), new Set([id(1), id(2)]))).toEqual([id(1), id(2)])
  })
})
