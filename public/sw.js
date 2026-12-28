// The worker of the notifications (ADR 0070 of egg-backend) and of nothing else: it has no "fetch", so every page comes from the server.

const ICON = "/icon-192x192.png"
const BADGE = "/badge-96x96.png"

/** A notice that must be seen although the site is open: the first one, which shows that they arrive. */
const GREETING = "greeting"

/** Safari withdraws the permission from a site that takes a push message and shows nothing; the others allow it while the site is on the screen. */
const mustShow = !/(Chrome|Firefox)\//.test(self.navigator.userAgent)

self.addEventListener("install", () => self.skipWaiting())
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()))

self.addEventListener("push", (event) => event.waitUntil(show(readNotice(event.data))))

self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  event.waitUntil(open(event.notification.data?.page ?? "/cabinet"))
})

/** What came, or a general text when it cannot be read: a browser that gets no notice at all shows one of its own words. */
function readNotice(data) {
  try {
    const { title, body, tag, navigate } = data.json().notification
    const { pathname, search, hash } = new URL(navigate, self.location.origin)
    // Only the page is taken from the address: a notice never leads to another site.
    return { title: String(title), body: String(body), tag: String(tag), page: `${pathname}${search}${hash}` }
  } catch {
    return { title: "EGG", body: "В вашем аккаунте есть новости.", tag: "news", page: "/cabinet" }
  }
}

async function show({ title, body, tag, page }) {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true })
  // The person is on the site: its counters tell the news, and a sound over them would only disturb.
  if (!mustShow && tag !== GREETING && windows.some((client) => client.visibilityState === "visible")) return
  await self.registration.showNotification(title, { body, tag, renotify: true, icon: ICON, badge: BADGE, lang: "ru", data: { page } })
}

/** The window that shows this page already, or a new one: a window with another page may hold something that is being typed. */
async function open(page) {
  const { pathname } = new URL(page, self.location.origin)
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true })
  const same = windows.find((client) => new URL(client.url).pathname === pathname)
  await (same ? same.focus() : self.clients.openWindow(page))
}
