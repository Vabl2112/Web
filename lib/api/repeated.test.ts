import { describe, expect, it } from "vitest"
import { ApiError, ConnectionError } from "./errors"
import { mayPass } from "./repeated"

describe("mayPass", () => {
  it("expects another answer from a server that is away, starting or busy", () => {
    expect(mayPass(new ConnectionError(new TypeError("Failed to fetch")))).toBe(true)
    for (const status of [429, 500, 502, 503, 504]) expect(mayPass(new ApiError(status, null)), String(status)).toBe(true)
  })

  it("takes a refusal for an answer: the session has ended, the feature is off", () => {
    for (const status of [400, 401, 403, 404, 426]) expect(mayPass(new ApiError(status, null)), String(status)).toBe(false)
  })
})
