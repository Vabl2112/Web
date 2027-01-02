import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

describe("awaitSite (ADR 0089)", () => {
  let site: typeof import("./site-back")
  let isUp: boolean
  let asked: number
  let told: number
  const seen = new EventTarget() as EventTarget & { visibilityState: string }

  beforeEach(async () => {
    vi.resetModules()
    vi.useFakeTimers()
    vi.spyOn(Math, "random").mockReturnValue(0)
    isUp = false
    asked = 0
    told = 0
    const tab = new EventTarget()
    tab.addEventListener("egg:site-back", () => told++)
    seen.visibilityState = "visible"
    vi.stubGlobal("window", tab)
    vi.stubGlobal("document", seen)
    vi.stubGlobal("fetch", async () => {
      asked++
      if (!isUp) throw new TypeError("Failed to fetch")
      return new Response("{}")
    })
    site = await import("./site-back")
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  const pass = (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000)

  it("asks every five seconds and tells the page once when the site answers, however many reads have failed", async () => {
    void site.awaitSite()
    void site.awaitSite()
    expect(site.isAwaiting()).toBe(true)
    await pass(16)
    expect([asked, told]).toEqual([3, 0])

    isUp = true
    await pass(5)

    expect([asked, told]).toEqual([4, 1])
    expect(site.isAwaiting()).toBe(false)
    await pass(600)
    expect(asked).toBe(4)
  })

  it("asks for nothing while the tab is out of sight, and at once on the return to it", async () => {
    void site.awaitSite()
    seen.visibilityState = "hidden"
    isUp = true
    await pass(600)
    expect(asked).toBe(0)

    seen.visibilityState = "visible"
    seen.dispatchEvent(new Event("visibilitychange"))
    await pass(0)

    expect([asked, told]).toEqual([1, 1])
  })

  it("lets a page that fails although the site answers try ever more seldom", async () => {
    isUp = true
    const pauses: number[] = []
    for (let time = 0; time < 5; time++) {
      const start = Date.now()
      const before = told
      void site.awaitSite()
      while (told === before) await pass(1)
      pauses.push((Date.now() - start) / 1000)
    }

    expect(pauses).toEqual([5, 15, 45, 60, 60])
  })

  it("becomes rare when the silence is no deploy", () => {
    expect([site.pauseOf(0, 0), site.pauseOf(23, 0), site.pauseOf(24, 0), site.pauseOf(24, 9)]).toEqual([5_000, 5_000, 30_000, 60_000])
  })
})
