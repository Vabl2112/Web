import { SWRConfig } from "swr"
import { describe, expect, it } from "vitest"
import { forgetEverything, hasShownPerson, isAnotherPerson, isPublicKey } from "./session"

describe("isPublicKey", () => {
  it("keeps what is read for everybody when the person changes", () => {
    expect(isPublicKey("features")).toBe(true)
    expect(isPublicKey("categories")).toBe(true)
    expect(isPublicKey("cities-mosk")).toBe(true)
  })

  it("forgets everything that belongs to a person", () => {
    for (const key of ["session", "conversations", "inbox-summary", "conversation-abc", "my-creator-profile", "my-listings", "admin-metrics-inquiries"]) {
      expect(isPublicKey(key), key).toBe(false)
    }
  })

  it("forgets a key that is not a plain string, because it is not known to be public", () => {
    expect(isPublicKey(["features", 1])).toBe(false)
    expect(isPublicKey(null)).toBe(false)
  })
})

describe("forgetEverything", () => {
  it("empties the lists that are read page after page too, and leaves what is public", async () => {
    const cache = SWRConfig.defaultValue.cache
    cache.set("categories", { data: ["Керамика"], _k: "categories" } as never)
    cache.set("inbox-summary", { data: { unread: 2 }, _k: "inbox-summary" } as never)
    cache.set('$inf$@"orders","list","BUYER",', { data: [{ items: ["заказ"] }] } as never)

    await forgetEverything()

    expect(cache.get("categories")?.data).toEqual(["Керамика"])
    expect(cache.get("inbox-summary")?.data).toBeUndefined()
    expect(cache.get('$inf$@"orders","list","BUYER",')?.data).toBeUndefined()
  })
})

describe("isAnotherPerson", () => {
  it("notices a person after another one, also with a time of nobody between them", () => {
    expect(hasShownPerson()).toBe(false)
    expect(isAnotherPerson("anna")).toBe(false)
    expect(isAnotherPerson("anna")).toBe(false)
    expect(isAnotherPerson("boris")).toBe(true)
    expect(isAnotherPerson("boris")).toBe(false)
    expect(hasShownPerson()).toBe(true)
  })
})
