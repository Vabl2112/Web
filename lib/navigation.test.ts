import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { LONGEST_WAIT_MS, isNavigating, navigationEnded, navigationStarted, onNavigation } from "./navigation"

const HERE = "https://egg.example.org/creators?q=ring"

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  navigationEnded()
  vi.useRealTimers()
})

describe("the page on its way", () => {
  it("is waited for from the click until it has come", () => {
    const heard = vi.fn()
    const stop = onNavigation(heard)

    navigationStarted("/creators/1", HERE)
    expect(isNavigating()).toBe(true)
    navigationEnded()
    expect(isNavigating()).toBe(false)
    expect(heard).toHaveBeenCalledTimes(2)

    stop()
    navigationStarted("/creators/2", HERE)
    expect(heard).toHaveBeenCalledTimes(2)
  })

  it("is another address: other parameters count, a jump within the page does not", () => {
    navigationStarted("/creators?q=vase", HERE)
    expect(isNavigating()).toBe(true)

    navigationStarted("/creators?q=ring#top", HERE)
    expect(isNavigating(), "the person has chosen to stay").toBe(false)
  })

  it("is not waited for without an end", () => {
    navigationStarted("/creators/1", HERE)
    vi.advanceTimersByTime(LONGEST_WAIT_MS)
    expect(isNavigating()).toBe(false)
  })
})
