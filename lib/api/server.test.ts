import { afterEach, describe, expect, it, vi } from "vitest"
import { apiOfPerson, serverApi } from "./server"

const TOKEN = "egg_s_0123456789abcdefABCDEF_-"

function answering() {
  const calls: Request[] = []
  vi.stubGlobal("fetch", async (request: Request, init?: RequestInit) => {
    expect(init?.cache).toBe("no-store")
    calls.push(request)
    if (new URL(request.url).pathname !== "/v1/me/slow") return Response.json({})
    return new Promise((_, refuse) => request.signal.addEventListener("abort", () => refuse(request.signal.reason)))
  })
  return calls
}

afterEach(() => vi.unstubAllGlobals())

describe("apiOfPerson", () => {
  it("reads with the session of the person and says that new cookies would be lost", async () => {
    const calls = answering()
    await apiOfPerson(TOKEN, AbortSignal.timeout(800))!.GET("/v1/me")

    expect(calls[0]!.headers.get("cookie")).toBe(`egg_sid=${TOKEN}`)
    expect(calls[0]!.headers.get("x-egg-page-server")).toBe("1")
    expect(calls[0]!.headers.get("x-egg-client")).toMatch(/^web\//)
  })

  it("passes on nothing that is not a token", () => {
    for (const value of [undefined, "", "1", "egg_s_", `${TOKEN}; role=admin`, `${TOKEN}\r\nX-Other: 1`]) expect(apiOfPerson(value, AbortSignal.timeout(800)), String(value)).toBeNull()
  })

  it("does not wait longer than its limit", async () => {
    answering()

    await expect(apiOfPerson(TOKEN, AbortSignal.timeout(20))!.GET("/v1/me/slow" as "/v1/me")).rejects.toMatchObject({ name: "TimeoutError" })
  })
})

describe("serverApi", () => {
  it("says nothing of the person whose page is drawn", async () => {
    const calls = answering()
    await serverApi.GET("/v1/categories")

    expect(calls[0]!.headers.get("cookie")).toBeNull()
    expect(calls[0]!.headers.get("x-egg-page-server")).toBeNull()
  })

  it("does not hold a page for a backend that takes the call and stays silent (ADR 0089)", async () => {
    answering()
    const timeout = AbortSignal.timeout.bind(AbortSignal)
    const limit = vi.spyOn(AbortSignal, "timeout").mockImplementation(() => timeout(20))

    await expect(serverApi.GET("/v1/me/slow" as "/v1/me")).rejects.toMatchObject({ name: "TimeoutError" })

    expect(limit).toHaveBeenCalledWith(10_000)
    limit.mockRestore()
  })
})
