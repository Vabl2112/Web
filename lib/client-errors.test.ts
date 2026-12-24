import { afterEach, describe, expect, it, vi } from "vitest"
import { clientErrorOf, isOurs, reportFromBrowser, sendClientError } from "./client-errors"

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

const failure = (message: string, stack?: string) => Object.assign(new TypeError(message), stack === undefined ? {} : { stack })

describe("the report about an error", () => {
  it("has the name, the text, the place and the page, and nothing of what stands after the path", () => {
    expect(clientErrorOf("RENDER", failure("x is undefined", "at a (b.js:1:2)"), "/creators?q=anna#top")).toEqual({
      kind: "RENDER",
      message: "TypeError: x is undefined",
      page: "/creators",
      stack: "at a (b.js:1:2)",
    })
  })

  it("keeps to the limits of the contract", () => {
    const report = clientErrorOf("SCRIPT", failure("m".repeat(900), "s".repeat(9000)), `/${"p".repeat(900)}`)

    expect([report.message.length, report.stack?.length, report.page?.length]).toEqual([500, 4000, 500])
    expect(clientErrorOf("SCRIPT", "", "/").message).not.toBe("")
  })

  it("carries the number that the web server gave to its error", () => {
    expect(clientErrorOf("SERVER", Object.assign(new Error("m"), { digest: "123" }), "/").digest).toBe("123")
  })
})

describe("whose error it is", () => {
  const origin = "https://egg.example.org"

  it("is ours when a script of our build is in the stack", () => {
    expect(isOurs(failure("m", `at a (${origin}/_next/static/chunks/a.js:1:1)`), origin)).toBe(true)
  })

  it("is not ours when an extension, a script of another site or nobody known has thrown it", () => {
    expect(isOurs(failure("m", "at a (chrome-extension://abc/a.js:1:1)"), origin)).toBe(false)
    expect(isOurs(failure("m", "at a (https://mc.yandex.ru/metrika/tag.js:1:1)"), origin)).toBe(false)
    expect(isOurs("Script error.", origin)).toBe(false)
    expect(isOurs(undefined, origin)).toBe(false)
  })
})

describe("sending", () => {
  it("does not mind when nobody answers", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")))

    await expect(sendClientError(clientErrorOf("SCRIPT", failure("m"), "/"), "/api")).resolves.toBeUndefined()
  })

  it("tells of each error once and of three from one page, without the cookies of the person", () => {
    const fetched = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal("fetch", fetched)
    vi.stubGlobal("window", { location: { pathname: "/creators" } })
    reportFromBrowser("SCRIPT", failure("while it is developed"))
    expect(fetched).not.toHaveBeenCalled()

    vi.stubEnv("NODE_ENV", "production")
    for (const message of ["a", "a", "b", "c", "d"]) reportFromBrowser("SCRIPT", failure(message))

    expect(fetched).toHaveBeenCalledTimes(3)
    const [address, init] = fetched.mock.calls[0]
    expect(address).toBe("/api/v1/meta/client-errors")
    expect(init).toMatchObject({ method: "POST", credentials: "omit", keepalive: true })
  })
})
