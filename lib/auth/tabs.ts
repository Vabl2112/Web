/** What happened to the session in one tab, for the other tabs of the site: they share it, but not what is on their screens. */
export type SessionNews = "signed-in" | "signed-out"

// One channel for telling and listening: a channel does not hear itself, while a second one in the same tab would.
let channel: BroadcastChannel | null = null

/** `null` in a browser without `BroadcastChannel`: its tabs find out when they get the focus. */
function open(): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") return null
  channel ??= new BroadcastChannel("egg-session")
  return channel
}

export function tellOtherTabs(news: SessionNews) {
  open()?.postMessage(news)
}

/** Calls [listener] with what the other tabs tell; the answer stops it. */
export function onSessionNews(listener: (news: SessionNews) => void): () => void {
  const heard = open()
  if (!heard) return () => {}
  const hear = (event: MessageEvent<SessionNews>) => listener(event.data)
  heard.addEventListener("message", hear)
  return () => heard.removeEventListener("message", hear)
}
