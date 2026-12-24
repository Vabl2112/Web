import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server"
import { NextRequest } from "next/server"
import { describe, expect, it } from "vitest"
import { NONCE_HEADER, config, proxy } from "./proxy"

const request = (path: string, cookie?: string) => new NextRequest(`http://localhost${path}`, cookie ? { headers: { cookie } } : undefined)

describe("proxy", () => {
  it("sends a guest from a page that needs a session to the login page, with the way back", () => {
    const response = proxy(request("/cabinet/listings?page=2"))

    expect(response.status).toBe(307)
    const location = new URL(response.headers.get("location") ?? "")
    expect(location.pathname).toBe("/login")
    expect(location.searchParams.get("returnTo")).toBe("/cabinet/listings?page=2")
  })

  it("lets a request with the marker cookie through, whatever the cookie says about roles", () => {
    const response = proxy(request("/admin/moderation", "egg_session=1"))

    expect(response.headers.get("location")).toBeNull()
    expect(response.headers.get("x-middleware-next")).toBe("1")
  })

  it("does not count an empty marker (a session that has ended)", () => {
    expect(proxy(request("/messages", "egg_session=")).headers.get("location")).not.toBeNull()
  })

  it("does not ask for a session on the other pages", () => {
    for (const path of ["/", "/creators", "/feedback", "/administration"]) {
      expect(proxy(request(path)).headers.get("location"), path).toBeNull()
    }
  })

  it("gives every answer a policy with a nonce of its own, and the page the same one (ADR 0055)", () => {
    const [first, second] = [proxy(request("/creators")), proxy(request("/creators"))]
    const nonceOf = (response: Response) => /'nonce-([^']+)'/.exec(response.headers.get("content-security-policy") ?? "")?.[1]

    expect(nonceOf(first)).toMatch(/^[0-9a-f-]{36}$/)
    expect(nonceOf(second)).not.toBe(nonceOf(first))
    expect(first.headers.get(`x-middleware-request-${NONCE_HEADER}`)).toBe(nonceOf(first))
    expect(first.headers.get("x-middleware-request-content-security-policy")).toBe(first.headers.get("content-security-policy"))
  })

  it("does not take the nonce from the visitor", () => {
    const response = proxy(new NextRequest("http://localhost/", { headers: { [NONCE_HEADER]: "guessed" } }))

    expect(response.headers.get(`x-middleware-request-${NONCE_HEADER}`)).not.toBe("guessed")
  })

  it("runs for the documents, and for the pages with a session also when only their data is asked for", () => {
    const matches = (path: string, headers?: Record<string, string>) =>
      unstable_doesMiddlewareMatch({ config, nextConfig: {}, url: path, headers })
    const click = { rsc: "1" }

    for (const path of ["/", "/creators/1", "/login", "/no/such/page"]) expect(matches(path), path).toBe(true)
    for (const path of ["/cabinet", "/cabinet/orders/1", "/messages", "/admin/people", "/feed"]) expect(matches(path, click), path).toBe(true)
    expect(matches("/creators/1", click)).toBe(false)
    expect(matches("/_next/static/chunks/a.js")).toBe(false)
    expect(matches("/api/v1/creators")).toBe(false)
  })
})
