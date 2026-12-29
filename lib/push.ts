import { expectOk, unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import type { components } from "@/lib/api/schema"

/**
 * The notifications of this browser (ADR 0070 of egg-backend). The browser makes a subscription, the API keeps it for the session, and the
 * worker (`public/sw.js`) shows what comes.
 */

/** Who switched the notifications on in this browser: only that person gets them back after a new login. */
export const PUSH_OWNER_KEY = "egg.push"
/** The offer under a message or an order was closed: it never comes back. */
export const PUSH_OFFER_KEY = "egg.push.offer"
/** For which account this tab has renewed the subscription. */
const PUSH_RENEWED_KEY = "egg.push.renewed"

/**
 * `home-screen`: an iPhone or iPad, where a site may notify only from the home screen; `denied`: the person has forbidden the
 * notifications of the site, only the settings of the browser change that.
 */
export type DeviceState = "unsupported" | "home-screen" | "denied" | "off" | "on"

export interface Device {
  state: DeviceState
  /** Whether the line that offers the notifications may be shown. */
  mayOffer: boolean
}

type SubscriptionInput = components["schemas"]["PushSubscriptionInput"]

/** Whether the browser is one of an iPhone or iPad; the iPad calls itself a Mac, but a Mac has no touch screen. */
export function isAppleTouch({ userAgent, maxTouchPoints }: Pick<Navigator, "userAgent" | "maxTouchPoints">): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)
}

const canPush = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window

function stored(storage: "localStorage" | "sessionStorage", key: string): string | null {
  try {
    return window[storage].getItem(key)
  } catch {
    return null
  }
}

function store(storage: "localStorage" | "sessionStorage", key: string, value: string | null) {
  try {
    if (value === null) window[storage].removeItem(key)
    else window[storage].setItem(key, value)
  } catch {
    // A browser that keeps nothing: the choice lasts as long as the page.
  }
}

const currentSubscription = async () => (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription()

async function stateFor(person: string): Promise<DeviceState> {
  if (!canPush()) return isAppleTouch(navigator) && !window.matchMedia("(display-mode: standalone)").matches ? "home-screen" : "unsupported"
  if (Notification.permission === "denied") return "denied"
  if (Notification.permission !== "granted" || stored("localStorage", PUSH_OWNER_KEY) !== person) return "off"
  return (await currentSubscription()) ? "on" : "off"
}

/** How the notifications of this browser stand for [person]. */
export async function readDevice(person: string): Promise<Device> {
  return { state: await stateFor(person), mayOffer: stored("localStorage", PUSH_OFFER_KEY) === null }
}

/** The subscription as the API wants it. */
export function subscriptionInput({ endpoint, keys }: PushSubscriptionJSON, greet: boolean): SubscriptionInput {
  if (!endpoint || !keys?.p256dh || !keys.auth) throw new Error("the browser gave a subscription without keys")
  return { endpoint, p256dh: keys.p256dh, auth: keys.auth, greet }
}

/** Whether a subscription was made for the key of the server: with another one the push service refuses what the server sends. */
export function isMadeFor(key: ArrayBuffer | null | undefined, publicKey: string): boolean {
  if (!key) return false
  const text = btoa(String.fromCharCode(...new Uint8Array(key)))
  return text.replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "") === publicKey
}

async function subscribe(greet: boolean) {
  const { publicKey } = await unwrap(api.GET("/v1/push/key"))
  await navigator.serviceWorker.register("/sw.js")
  const { pushManager } = await navigator.serviceWorker.ready
  let subscription = await pushManager.getSubscription()
  if (subscription && !isMadeFor(subscription.options.applicationServerKey, publicKey)) {
    await subscription.unsubscribe()
    subscription = null
  }
  subscription ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey })
  await expectOk(api.PUT("/v1/me/push-subscription", { body: subscriptionInput(subscription.toJSON(), greet) }))
}

/** Asks for the permission and subscribes. The question comes first, with nothing before it: Safari asks only while it handles the tap. */
export async function turnOn(person: string): Promise<DeviceState> {
  const permission = await Notification.requestPermission()
  if (permission !== "granted") return permission === "denied" ? "denied" : "off"
  await subscribe(true)
  store("localStorage", PUSH_OWNER_KEY, person)
  store("sessionStorage", PUSH_RENEWED_KEY, person)
  return "on"
}

/** The API forgets the browser first: if that fails the switch stays on, and it is true. */
export async function turnOff(): Promise<DeviceState> {
  await expectOk(api.DELETE("/v1/me/push-subscription"))
  store("localStorage", PUSH_OWNER_KEY, null)
  await (await currentSubscription())?.unsubscribe()
  return "off"
}

export const closeOffer = () => store("localStorage", PUSH_OFFER_KEY, "closed")

/** The session has ended, and the subscription with it: the next login makes a new one. */
export const forgetRenewal = () => store("sessionStorage", PUSH_RENEWED_KEY, null)

/**
 * Gives the subscription to the present session of [person], once in a tab: the old session may have ended, and the browser may have changed
 * the address. Returns whether there was something to do. A failure is not shown, the letters come anyway; the next tab tries again.
 */
export async function renew(person: string): Promise<boolean> {
  const owner = stored("localStorage", PUSH_OWNER_KEY)
  // The session of the owner may have ended by itself, without the way out that takes the notices along.
  if (owner !== null && owner !== person) await closeAllNotices()
  const wanted = canPush() && Notification.permission === "granted" && owner === person
  if (!wanted || stored("sessionStorage", PUSH_RENEWED_KEY) === person) return false
  store("sessionStorage", PUSH_RENEWED_KEY, person)
  await subscribe(false).catch(forgetRenewal)
  return true
}

async function closeShown(which?: GetNotificationOptions) {
  if (!canPush() || Notification.permission !== "granted") return
  const registration = await navigator.serviceWorker.getRegistration("/")
  for (const notice of (await registration?.getNotifications(which)) ?? []) notice.close()
}

/** Takes the notices about [tag] from the screen of the device: the person sees the thing itself. */
export async function closeNotices(tag: string) {
  if (stored("localStorage", PUSH_OWNER_KEY) !== null) await closeShown({ tag })
}

/**
 * Takes all the notices of the site from the screen of the device: they name the people whom the person who has left deals with, and the
 * next one at a shared computer would read them. A browser that fails here must hold nobody back.
 */
export const closeAllNotices = () => closeShown().catch(() => undefined)
