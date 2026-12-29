import { createDecipheriv, createECDH, hkdfSync, randomBytes, randomUUID } from "node:crypto"
import { createServer, type Server } from "node:http"
import type { BrowserContext } from "@playwright/test"
import { expect } from "./test"

/** Where the backend of the tests may send besides the real push services (`egg.push.test-origin` of the profile `local`). */
const PORT = 8095
const HEADER = 21
const POINT = 65

export interface Notice {
  title: string
  body: string
  tag: string
  navigate: string
}

/** A browser that has subscribed: its address at the push service of the tests and its keys. */
export class Device {
  readonly path = `/push/${randomUUID()}`
  readonly endpoint = `http://localhost:${PORT}${this.path}`
  readonly auth = randomBytes(16)
  private readonly keys = createECDH("prime256v1")
  readonly point: Buffer
  /** What has come, as JSON the way the worker gets it. */
  readonly messages: string[] = []

  constructor() {
    this.point = this.keys.generateKeys()
  }

  /** The decryption of RFC 8291, which the browser does before it wakes the worker. */
  receive(message: Buffer) {
    const salt = message.subarray(0, 16)
    const sender = message.subarray(HEADER, HEADER + POINT)
    const info = Buffer.concat([Buffer.from("WebPush: info\0"), this.point, sender])
    const material = Buffer.from(hkdfSync("sha256", this.keys.computeSecret(sender), this.auth, info, 32))
    const key = Buffer.from(hkdfSync("sha256", material, salt, "Content-Encoding: aes128gcm\0", 16))
    const nonce = Buffer.from(hkdfSync("sha256", material, salt, "Content-Encoding: nonce\0", 12))
    const decipher = createDecipheriv("aes-128-gcm", key, nonce)
    decipher.setAuthTag(message.subarray(-16))
    const plain = Buffer.concat([decipher.update(message.subarray(HEADER + POINT, -16)), decipher.final()])
    this.messages.push(plain.subarray(0, -1).toString("utf8"))
  }

  notices(): Notice[] {
    return this.messages.map((text) => (JSON.parse(text) as { notification: Notice }).notification)
  }

  /** The notice about [tag]; a message leaves the backend ten seconds after it was written. */
  async notice(tag: string): Promise<Notice> {
    await expect.poll(() => this.notices().map((notice) => notice.tag), { timeout: 25_000 }).toContain(tag)
    return this.notices().findLast((notice) => notice.tag === tag)!
  }
}

/** The push service of the tests: nothing of a spec reaches Google, Mozilla or Apple. */
export class PushService {
  private readonly devices = new Map<string, Device>()
  private server: Server | undefined

  async start() {
    const server = createServer((request, response) => {
      const chunks: Buffer[] = []
      request.on("data", (chunk: Buffer) => chunks.push(chunk))
      request.on("end", () => {
        const device = this.devices.get(request.url ?? "")
        device?.receive(Buffer.concat(chunks))
        response.writeHead(device ? 201 : 410).end()
      })
    })
    this.server = server
    await new Promise<void>((resolve, reject) => server.once("error", reject).listen(PORT, "127.0.0.1", resolve))
  }

  async stop() {
    await new Promise((resolve) => this.server?.close(resolve))
  }

  /**
   * Gives the browser of [context] a subscription here instead of the one at the service of its maker, and answers the question about the
   * permission with yes. Everything else is real: the pages, the worker and the API.
   */
  async connect(context: BrowserContext): Promise<Device> {
    const device = new Device()
    this.devices.set(device.path, device)
    const facts = { endpoint: device.endpoint, keys: { p256dh: device.point.toString("base64url"), auth: device.auth.toString("base64url") } }
    await context.addInitScript(browserWithPush, facts)
    return device
  }
}

/** Where the browser of a spec keeps the tags of the notices that are on its screen: one without a window shows none of its own. */
export const SHOWN_KEY = "e2e.push.shown"

/** Runs in every page before its own scripts; what the person has chosen lives as long as the browser. */
function browserWithPush(facts: { endpoint: string; keys: { p256dh: string; auth: string } }) {
  const GRANTED = "e2e.push.granted"
  const KEY = "e2e.push.key"
  const subscription = () => {
    const key = localStorage.getItem(KEY)
    if (key === null) return null
    const bytes = atob(key.replaceAll("-", "+").replaceAll("_", "/"))
    return {
      endpoint: facts.endpoint,
      options: { applicationServerKey: Uint8Array.from(bytes, (letter) => letter.charCodeAt(0)).buffer },
      toJSON: () => ({ ...facts, expirationTime: null }),
      unsubscribe: async () => {
        localStorage.removeItem(KEY)
        return true
      },
    }
  }
  const pushManager = {
    getSubscription: async () => subscription(),
    subscribe: async ({ applicationServerKey }: { applicationServerKey: string }) => {
      localStorage.setItem(KEY, applicationServerKey)
      return subscription()
    },
  }
  class Permission {
    static get permission() {
      return localStorage.getItem(GRANTED) === null ? "default" : "granted"
    }
    static async requestPermission() {
      localStorage.setItem(GRANTED, "yes")
      return "granted"
    }
  }
  Object.defineProperty(window, "Notification", { value: Permission, configurable: true })
  if (!("PushManager" in window)) Object.defineProperty(window, "PushManager", { value: class {}, configurable: true })
  if ("ServiceWorkerRegistration" in window) {
    Object.defineProperty(ServiceWorkerRegistration.prototype, "pushManager", { get: () => pushManager, configurable: true })
    const shown = () => JSON.parse(localStorage.getItem("e2e.push.shown") ?? "[]") as string[]
    ServiceWorkerRegistration.prototype.getNotifications = async ({ tag }: GetNotificationOptions = {}) =>
      shown()
        .filter((of) => !tag || of === tag)
        .map((of) => ({ close: () => localStorage.setItem("e2e.push.shown", JSON.stringify(shown().filter((left) => left !== of))) }) as Notification)
  }
}
