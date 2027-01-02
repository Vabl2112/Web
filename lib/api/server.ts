import { notFound } from "next/navigation"
import { type ApiClient, baseUrl, createApiClient, serverHooks } from "./client"
import { toApiError } from "./errors"
import type { Answer } from "./answers"

/** A client that calls the backend itself (`EGG_API_INTERNAL_URL`); [prepare] may add to each request. No answer is cached (D6). */
const clientOf = (prepare: (request: Request) => Request) =>
  createApiClient({
    baseUrl: baseUrl(),
    version: process.env.NEXT_PUBLIC_EGG_WEB_VERSION ?? "0",
    hooks: serverHooks,
    currentPath: () => ({ pathname: "/", search: "" }),
    fetch: ((input: RequestInfo | URL, init?: RequestInit) => fetch(prepare(new Request(input, init)), { cache: "no-store" })) as typeof fetch,
  })

/** A backend that takes a call and stays silent would hold the page for five minutes; the error page after this time can be tried again. */
const PUBLIC_LIMIT_MS = 10_000

/**
 * The client for the Server Components. It sends no cookie of the user: what it reads is the same for everybody, and a showcase that
 * moderation has just approved shows at once.
 */
export const serverApi = clientOf((request) => new Request(request, { signal: AbortSignal.any([request.signal, AbortSignal.timeout(PUBLIC_LIMIT_MS)]) }))

/** The cookie with the token of the session, and what a token looks like: nothing else is passed on. */
export const SESSION_COOKIE = "egg_sid"
const TOKEN = /^egg_s_[\w-]+$/

/**
 * The client that reads for the person who opens a page of their own, with the session of their browser (ADR 0067, 0086); `null` when there
 * is no session. Its calls end with [limit]. The header tells the backend that new cookies would not reach the browser.
 */
export function apiOfPerson(token: string | undefined, limit: AbortSignal): ApiClient | null {
  if (!token || !TOKEN.test(token)) return null
  return clientOf((request) => {
    const own = new Request(request, { signal: limit })
    own.headers.set("Cookie", `${SESSION_COOKIE}=${token}`)
    own.headers.set("X-EGG-Page-Server", "1")
    return own
  })
}

/** The data of a call made while a page renders: `404` (and `400`, an id that is not an id) shows the page "not found", any other failure the error page. */
export async function loadOrNotFound<T>(call: Promise<Answer<T>>): Promise<T> {
  const { data, error, response } = await call
  if (response.status === 404 || response.status === 400) notFound()
  if (!response.ok) throw toApiError(response.status, error)
  return data as T
}
