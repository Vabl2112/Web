import { describe, expect, it } from "vitest"
import { isAppleTouch, isMadeFor, subscriptionInput } from "@/lib/push"

describe("isAppleTouch", () => {
  const of = (userAgent: string, maxTouchPoints = 0) => isAppleTouch({ userAgent, maxTouchPoints })

  it("knows an iPhone and an iPad, whatever the browser, and an iPad that calls itself a Mac", () => {
    expect(of("Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 CriOS/149.0 Mobile/15E148 Safari/604.1", 5)).toBe(true)
    expect(of("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/26.1 Safari/605.1.15", 5)).toBe(true)
  })

  it("leaves a Mac and an Android alone", () => {
    expect(of("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/26.1 Safari/605.1.15")).toBe(false)
    expect(of("Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/149.0.0.0 Mobile Safari/537.36", 5)).toBe(false)
  })
})

describe("isMadeFor", () => {
  const key = new Uint8Array([4, 251, 255, 190, 0]).buffer

  it("compares the key of the subscription with the key of the server", () => {
    expect(isMadeFor(key, "BPv_vgA")).toBe(true)
    expect(isMadeFor(key, "BPv_vgB")).toBe(false)
    expect(isMadeFor(null, "BPv_vgA")).toBe(false)
  })
})

describe("subscriptionInput", () => {
  it("takes the address and the keys, and refuses a subscription without them", () => {
    const json = { endpoint: "https://push.example.org/1", expirationTime: null, keys: { p256dh: "p", auth: "a" } }
    expect(subscriptionInput(json, true)).toEqual({ endpoint: "https://push.example.org/1", p256dh: "p", auth: "a", greet: true })
    expect(() => subscriptionInput({ ...json, keys: {} }, true)).toThrow()
  })
})
