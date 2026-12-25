import { describe, expect, it } from "vitest"
import {
  METRIKA_OPTIONS,
  cookieDomainsOf,
  counterAllowed,
  isCounted,
  isMetrikaName,
  isRefusal,
  metrikaIdOf,
  pageUrlOf,
  refererOf,
  refusalRecord,
} from "./metrika"

describe("metrikaIdOf", () => {
  it("[AC-69] reads the number of the counter and nothing else", () => {
    expect(metrikaIdOf("12345678")).toBe(12345678)
    expect(metrikaIdOf(" 12345678\n")).toBe(12345678)
    expect(metrikaIdOf(undefined)).toBeNull()
    expect(metrikaIdOf("")).toBeNull()
    expect(metrikaIdOf("0")).toBeNull()
    expect(metrikaIdOf("12345678;alert(1)")).toBeNull()
    expect(metrikaIdOf("1e9")).toBeNull()
    expect(metrikaIdOf("1234567890123")).toBeNull()
  })
})

describe("the refusal", () => {
  it("[AC-69] reads back what was kept", () => {
    expect(refusalRecord(new Date("2026-12-25T10:00:00Z"))).toBe('{"choice":"denied","at":"2026-12-25"}')
    expect(isRefusal(refusalRecord(new Date()))).toBe(true)
  })

  it("[AC-69] keeps a refusal given to the former banner, whatever its version", () => {
    expect(isRefusal(JSON.stringify({ choice: "denied", version: "metrika-2026-12", at: "2026-12-11" }))).toBe(true)
  })

  it("[AC-69] is not there for nothing, a broken value and a former consent", () => {
    for (const kept of [null, "", "denied", "{", "null", "[]", JSON.stringify({ choice: "granted", version: "metrika-2026-12" })]) {
      expect(isRefusal(kept), String(kept)).toBe(false)
    }
  })
})

describe("what is counted", () => {
  it("[AC-69] leaves out the work of the staff and the pages with a token from a letter", () => {
    for (const path of ["/admin", "/admin/moderation/1", "/reset-password", "/verify-email", "/unsubscribe"]) {
      expect(isCounted(path), path).toBe(false)
    }
    for (const path of ["/", "/listings", "/listings/1", "/cabinet/statistics", "/privacy", "/administrators", "/verify-emailing"]) {
      expect(isCounted(path), path).toBe(true)
    }
  })

  it("[AC-69] sends the address of a page and of the page before it without the query and the hash", () => {
    const origin = "https://egg.example.org"

    expect(pageUrlOf(origin, "/listings")).toBe("https://egg.example.org/listings")
    expect(refererOf("https://egg.example.org/reset-password?token=secret#top", origin)).toBe("https://egg.example.org/reset-password")
    expect(refererOf("https://yandex.ru/search/?text=egg", origin)).toBe("https://yandex.ru/search/?text=egg")
    expect(refererOf("", origin)).toBeUndefined()
    expect(refererOf("not an address", origin)).toBeUndefined()
  })

  it("[AC-69] starts the counter for a site of one page with Webvisor and the maps of clicks off", () => {
    expect(METRIKA_OPTIONS).toEqual({ defer: true, clickmap: false, trackLinks: true, accurateTrackBounce: true, webvisor: false })
  })

  it("[AC-69] lets the counter run only with a counter, no refusal and a counted page", () => {
    expect(counterAllowed(12345678, false, "/listings")).toBe(true)
    expect(counterAllowed(null, false, "/listings")).toBe(false)
    expect(counterAllowed(12345678, true, "/listings")).toBe(false)
    expect(counterAllowed(12345678, undefined, "/listings")).toBe(false)
    expect(counterAllowed(12345678, false, "/admin/moderation")).toBe(false)
  })
})

describe("what a refusal deletes", () => {
  it("[AC-69] knows the cookies and keys of the counter", () => {
    expect(isMetrikaName("_ym_uid")).toBe(true)
    expect(isMetrikaName("_ym12345678_lastHit")).toBe(true)
    expect(isMetrikaName("egg_session")).toBe(false)
    expect(isMetrikaName("egg.metrika")).toBe(false)
  })

  it("[AC-69] tries the host and each parent domain but the last label", () => {
    expect(cookieDomainsOf("www.egg.example.org")).toEqual(["www.egg.example.org", "egg.example.org", "example.org"])
    expect(cookieDomainsOf("egg.ru")).toEqual(["egg.ru"])
    expect(cookieDomainsOf("localhost")).toEqual([])
    expect(cookieDomainsOf("127.0.0.1")).toEqual([])
    expect(cookieDomainsOf("[::1]")).toEqual([])
  })
})
