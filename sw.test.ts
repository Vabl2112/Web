import { readFileSync } from "node:fs"
import vm from "node:vm"
import { describe, expect, it, vi } from "vitest"

const CHROME = "Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Mobile Safari/537.36"
const FIREFOX = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:150.0) Gecko/20100101 Firefox/150.0"
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1"

interface Client {
  url: string
  visibilityState: "visible" | "hidden"
}

/** Runs the worker as the browser does, with the windows of the site that are open. */
function startWorker({ userAgent = CHROME, windows = [] as Client[] } = {}) {
  const listeners = new Map<string, (event: unknown) => void>()
  const clients = windows.map((client) => ({ ...client, focus: vi.fn() }))
  const showNotification = vi.fn<(title: string, options: object) => Promise<void>>(async () => undefined)
  const openWindow = vi.fn<(page: string) => Promise<void>>(async () => undefined)
  const self = {
    navigator: { userAgent },
    location: { origin: "https://egg.example.org" },
    addEventListener: (name: string, listener: (event: unknown) => void) => listeners.set(name, listener),
    registration: { showNotification },
    clients: { matchAll: async () => clients, openWindow, claim: async () => undefined },
    skipWaiting: async () => undefined,
  }
  vm.runInNewContext(readFileSync("public/sw.js", "utf8"), { self, URL })
  const fire = async (name: string, event: object) => {
    const waited: Promise<unknown>[] = []
    listeners.get(name)?.({ ...event, waitUntil: (work: Promise<unknown>) => waited.push(work) })
    await Promise.all(waited)
  }
  return {
    listeners,
    clients,
    showNotification,
    openWindow,
    push: (text: string) => fire("push", { data: { json: () => JSON.parse(text) as unknown } }),
    click: (page: string) => fire("notificationclick", { notification: { close: vi.fn(), data: { page } } }),
  }
}

const messageOf = (navigate: string, tag = "chat-1") =>
  JSON.stringify({ web_push: 8030, notification: { title: "Анна", body: "Новое сообщение", navigate, tag, lang: "ru" } })
const MESSAGE = messageOf("https://egg.example.org/messages/1")

describe("the worker of the notifications", () => {
  it("shows who and what, and remembers the page", async () => {
    const worker = startWorker()
    await worker.push(MESSAGE)

    expect(worker.showNotification).toHaveBeenCalledWith("Анна", expect.objectContaining({ body: "Новое сообщение", tag: "chat-1", data: { page: "/messages/1" } }))
  })

  it("never touches the pages of the site", () => {
    expect([...startWorker().listeners.keys()].sort()).toEqual(["activate", "install", "notificationclick", "push"])
  })

  it("takes only the page from the address, so a notice cannot lead to another site", async () => {
    const worker = startWorker()
    await worker.push(messageOf("https://evil.example/cabinet/orders/1?a=b#c"))

    expect(worker.showNotification.mock.calls[0]?.[1]).toMatchObject({ data: { page: "/cabinet/orders/1?a=b#c" } })
  })

  it("shows a general text for something it cannot read", async () => {
    const worker = startWorker()
    await worker.push("{}")

    expect(worker.showNotification).toHaveBeenCalledWith("EGG", expect.objectContaining({ data: { page: "/cabinet" } }))
  })

  it.each([CHROME, FIREFOX])("stays quiet while the site is on the screen (%s)", async (userAgent) => {
    const seen = startWorker({ userAgent, windows: [{ url: "https://egg.example.org/", visibilityState: "visible" }] })
    await seen.push(MESSAGE)
    expect(seen.showNotification).not.toHaveBeenCalled()

    const hidden = startWorker({ userAgent, windows: [{ url: "https://egg.example.org/", visibilityState: "hidden" }] })
    await hidden.push(MESSAGE)
    expect(hidden.showNotification).toHaveBeenCalledTimes(1)
  })

  it("shows the first notice on the open site too, and on an iPhone every one", async () => {
    const windows: Client[] = [{ url: "https://egg.example.org/cabinet/account", visibilityState: "visible" }]
    const first = startWorker({ windows })
    await first.push(messageOf("https://egg.example.org/cabinet/account", "greeting"))
    expect(first.showNotification).toHaveBeenCalledTimes(1)

    const iphone = startWorker({ userAgent: IPHONE, windows })
    await iphone.push(MESSAGE)
    expect(iphone.showNotification).toHaveBeenCalledTimes(1)
  })

  it("opens the window that has the page, or a new one", async () => {
    const worker = startWorker({
      windows: [
        { url: "https://egg.example.org/listings", visibilityState: "visible" },
        { url: "https://egg.example.org/messages/1?from=mail", visibilityState: "hidden" },
      ],
    })
    await worker.click("/messages/1")
    expect(worker.clients[1]?.focus).toHaveBeenCalled()
    expect(worker.openWindow).not.toHaveBeenCalled()

    await worker.click("/cabinet/orders/2")
    expect(worker.openWindow).toHaveBeenCalledWith("/cabinet/orders/2")
    expect(worker.clients[0]?.focus).not.toHaveBeenCalled()
  })
})
