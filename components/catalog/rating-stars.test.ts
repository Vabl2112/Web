import { describe, expect, it } from "vitest"
import { filledPart } from "./rating-stars"

describe("filledPart", () => {
  const row = (value: number) => [1, 2, 3, 4, 5].map((star) => filledPart(value, star))

  it("fills the stars by halves, so 4.5 is not drawn as five", () => {
    expect(row(5)).toEqual([100, 100, 100, 100, 100])
    expect(row(4.8)).toEqual([100, 100, 100, 100, 100])
    expect(row(4.5)).toEqual([100, 100, 100, 100, 50])
    expect(row(4.2)).toEqual([100, 100, 100, 100, 0])
    expect(row(3.4)).toEqual([100, 100, 100, 50, 0])
    expect(row(1)).toEqual([100, 0, 0, 0, 0])
  })
})
