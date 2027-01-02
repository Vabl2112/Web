import { describe, expect, it } from "vitest"
import { sentSize, shrunkImage } from "./shrink-image"

describe("sentSize (ADR 0088)", () => {
  it("keeps the shape of a large photo and never enlarges a small one", () => {
    expect(sentSize(4000, 3000)).toEqual({ width: 1920, height: 1440 })
    expect(sentSize(3000, 4000)).toEqual({ width: 1920, height: 2560 })
    expect(sentSize(800, 600)).toEqual({ width: 800, height: 600 })
  })

  it("stays within what Safari draws, also for a very long picture", () => {
    const { width, height } = sentSize(1900, 20_000)
    expect(width * height).toBeLessThanOrEqual(16_050_000)
    expect(height / width).toBeCloseTo(20_000 / 1900, 1)
  })
})

describe("shrunkImage", () => {
  it("sends a small photo, and one the browser cannot redraw, as it is", async () => {
    const small = new File([new Uint8Array(1000)], "a.jpg", { type: "image/jpeg" })
    expect(await shrunkImage(small, true)).toBe(small)
    // Here, without a browser, nothing can be drawn at all.
    const large = new File([new Uint8Array(2_000_000)], "b.jpg", { type: "image/jpeg" })
    expect(await shrunkImage(large, true)).toBe(large)
  })
})
