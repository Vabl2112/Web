import { NextResponse, type NextRequest } from "next/server"
import { contentSecurityPolicy } from "./scripts/csp.mjs"

/** The cookie that says "a session exists": it has no secret, the token is another cookie that nothing here reads (AC-40 (а)). */
export const SESSION_MARKER_COOKIE = "egg_session"

/** Hands the nonce of the answer to the layout, for the scripts that we write into the page ourselves. */
export const NONCE_HEADER = "x-nonce"

/** Hands the layout the address of a page of the person that is opened as a document, so that its data is read with it (ADR 0067, 0086). */
export const PERSONAL_HEADER = "x-egg-personal"

/** The cabinet, the feed, the front page, which is the feed or the way to the own showcase, and the links to a conversation in the letters. */
const PERSONAL = /^\/($|(cabinet|feed|messages)(\/|$))/
const NEEDS_SESSION = /^\/(cabinet|messages|admin|feed)(\/|$)/

/**
 * Three things happen before a page is drawn.
 *
 * A guest goes from the pages that need a session to the login page, and back to where they were going. This only looks for the marker
 * cookie: it does not read the token and does not know the roles, so the API alone decides who may do what (a page that the API
 * refuses with `403` shows "no access").
 *
 * Every page gets a policy with a nonce of its own (ADR 0055). Next finds it in the headers of the request and puts it on its scripts.
 *
 * The layout learns that a page of a signed-in person is opened, and which: a layout does not know its address by itself.
 */
export function proxy(request: NextRequest) {
  const guest = !request.cookies.get(SESSION_MARKER_COOKIE)?.value
  if (guest && NEEDS_SESSION.test(request.nextUrl.pathname)) return toLogin(request)

  const nonce = crypto.randomUUID()
  const policy = contentSecurityPolicy({
    nonce,
    mediaOrigin: process.env.EGG_MEDIA_ORIGIN,
    development: process.env.NODE_ENV !== "production",
  })
  const headers = new Headers(request.headers)
  headers.set(NONCE_HEADER, nonce)
  headers.delete(PERSONAL_HEADER)
  // A move between pages asks for the page only: the browser has the data of the person then, or reads it itself.
  if (!guest && PERSONAL.test(request.nextUrl.pathname) && request.headers.get("sec-fetch-dest") === "document") {
    headers.set(PERSONAL_HEADER, `${request.nextUrl.pathname}${request.nextUrl.search}`)
  }
  headers.set("Content-Security-Policy", policy)
  const response = NextResponse.next({ request: { headers } })
  response.headers.set("Content-Security-Policy", policy)
  return response
}

function toLogin(request: NextRequest) {
  const login = request.nextUrl.clone()
  login.pathname = "/login"
  login.search = `?returnTo=${encodeURIComponent(`${request.nextUrl.pathname}${request.nextUrl.search}`)}`
  return NextResponse.redirect(login)
}

export const config = {
  matcher: [
    // The pages that need a session, however they are asked for: a click asks for the data of the page only.
    "/cabinet/:path*",
    "/messages/:path*",
    "/admin/:path*",
    "/feed",
    // The documents. The policy belongs to them; the data of a page and the files of the build run under the one of their document.
    {
      source: "/((?!api/|_next/).*)",
      missing: [
        { type: "header", key: "rsc" },
        { type: "header", key: "next-router-prefetch" },
      ],
    },
  ],
}
