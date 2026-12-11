import { describe, expect, it } from "vitest"
import { SWIPE_PX, swipeStep, viewerCounter } from "./image-viewer"

describe("viewerCounter", () => {
  it("counts from one", () => {
    expect(viewerCounter(0, 12, false)).toBe("1 из 12")
    expect(viewerCounter(11, 12, false)).toBe("12 из 12")
  })

  it("marks that more pictures can still be loaded", () => {
    expect(viewerCounter(2, 24, true)).toBe("3 из 24+")
  })
})

describe("swipeStep", () => {
  it("goes to the next picture when the finger moves left and to the previous one when it moves right", () => {
    expect(swipeStep(-(SWIPE_PX + 1), 0)).toBe(1)
    expect(swipeStep(SWIPE_PX + 1, 10)).toBe(-1)
  })

  it("ignores a tap, a short move and a mostly vertical move", () => {
    expect(swipeStep(0, 0)).toBe(0)
    expect(swipeStep(SWIPE_PX, 0)).toBe(0)
    expect(swipeStep(-80, 120)).toBe(0)
  })
})
