import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { PUSH_OWNER_KEY, closeAllNotices, closeNotices, renew } from "@/lib/push"

/** A browser with the notices on its screen, each known by its tag; the worker, the storage and the permission are all the page needs. */
function browserWith(tags: string[], { owner, permission = "granted" }: { owner: string | null; permission?: NotificationPermission }) {
  let shown = tags
  const getNotifications = async ({ tag }: { tag?: string } = {}) =>
    shown.filter((of) => tag === undefined || of === tag).map((of) => ({ close: () => void (shown = shown.filter((left) => left !== of)) }))
  const kept = new Map(owner === null ? [] : [[PUSH_OWNER_KEY, owner]])
  const storage = { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) }
  vi.stubGlobal("navigator", { serviceWorker: { getRegistration: async () => ({ getNotifications }) } })
  vi.stubGlobal("Notification", { permission })
  vi.stubGlobal("window", { PushManager: class {}, Notification, localStorage: storage, sessionStorage: storage })
  return () => shown
}

beforeEach(() => vi.unstubAllGlobals())
afterEach(() => vi.unstubAllGlobals())

describe("the notices on the screen of the device", () => {
  it("go one by one while the person sees the things they are about", async () => {
    const shown = browserWith(["chat-1", "order-2"], { owner: "anna" })
    await closeNotices("chat-1")
    expect(shown()).toEqual(["order-2"])
  })

  it("all go when the person leaves, also after they have switched the notifications off", async () => {
    const shown = browserWith(["chat-1", "order-2"], { owner: null })
    await closeAllNotices()
    expect(shown()).toEqual([])
  })

  it("all go when somebody else signs in, and stay when the same person comes back", async () => {
    const others = browserWith(["chat-1"], { owner: "anna" })
    expect(await renew("boris")).toBe(false)
    expect(others()).toEqual([])

    const own = browserWith(["chat-1"], { owner: "anna" })
    await renew("anna").catch(() => undefined)
    expect(own()).toEqual(["chat-1"])
  })

  it("are not asked for in a browser that shows none", async () => {
    const shown = browserWith(["chat-1"], { owner: "anna", permission: "denied" })
    await closeAllNotices()
    expect(shown()).toEqual(["chat-1"])
  })
})
