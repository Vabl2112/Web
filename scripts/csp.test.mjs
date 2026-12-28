import { describe, expect, it } from "vitest"
import { METRIKA_ORIGINS, contentSecurityPolicy as policyOf, originOf } from "./csp.mjs"

const contentSecurityPolicy = (options = {}) => policyOf({ nonce: "abc", ...options })
const directive = (policy, name) => policy.split("; ").find((part) => part.startsWith(`${name} `))

describe("contentSecurityPolicy", () => {
  const metrika = METRIKA_ORIGINS.join(" ")

  it("lets images come from this site, from the media origin and from Yandex Metrika only", () => {
    const policy = contentSecurityPolicy({ mediaOrigin: "https://media.example.org/media/" })

    expect(directive(policy, "img-src")).toBe(`img-src 'self' data: https://media.example.org ${metrika}`)
  })

  it("has no media origin when none is given", () => {
    expect(directive(contentSecurityPolicy(), "img-src")).toBe(`img-src 'self' data: ${metrika}`)
    expect(directive(contentSecurityPolicy({ mediaOrigin: "  " }), "img-src")).toBe(`img-src 'self' data: ${metrika}`)
  })

  it("lets the counter of Yandex Metrika load and send, and nothing else of another site (ADR 0033)", () => {
    const policy = contentSecurityPolicy()

    expect(directive(policy, "script-src")).toBe("script-src 'self' 'nonce-abc' 'strict-dynamic' https://mc.yandex.ru https://yastatic.net")
    expect(directive(policy, "connect-src")).toBe(`connect-src 'self' ${metrika}`)
    expect(METRIKA_ORIGINS).toContain("https://mc.yandex.ru")
    expect(METRIKA_ORIGINS.every((origin) => /^https:\/\/mc\.yandex\.[a-z.]+$/.test(origin))).toBe(true)
    expect(policy).not.toContain("webvisor")
    expect(policy).not.toContain("wss:")
  })

  it("runs no script without the nonce of the answer (ADR 0055)", () => {
    expect(directive(contentSecurityPolicy(), "script-src")).not.toContain("unsafe-inline")
  })

  it("lets the worker of the notifications start, from this site only (ADR 0070)", () => {
    expect(directive(contentSecurityPolicy(), "worker-src")).toBe("worker-src 'self'")
  })

  it("stops the build for a media origin that is not an address", () => {
    expect(() => originOf("media")).toThrow()
    expect(originOf("https://media.example.org/media/")).toBe("https://media.example.org")
    expect(originOf(undefined)).toBe("")
  })

  it("forbids framing, plugins, other bases and forms to other sites", () => {
    const policy = contentSecurityPolicy()

    expect(directive(policy, "frame-ancestors")).toBe("frame-ancestors 'none'")
    expect(directive(policy, "object-src")).toBe("object-src 'none'")
    expect(directive(policy, "base-uri")).toBe("base-uri 'self'")
    expect(directive(policy, "form-action")).toBe("form-action 'self'")
    expect(directive(policy, "default-src")).toBe("default-src 'self'")
  })

  it("allows eval only in development", () => {
    expect(directive(contentSecurityPolicy({ development: true }), "script-src")).toContain("'unsafe-eval'")
    expect(directive(contentSecurityPolicy({ development: false }), "script-src")).not.toContain("'unsafe-eval'")
  })
})
