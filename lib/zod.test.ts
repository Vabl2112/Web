import { afterEach, describe, expect, it, vi } from "vitest"
import { z } from "./zod"

afterEach(() => vi.unstubAllGlobals())

describe("the checks of the forms", () => {
  it("do not build code from text, which the policy of the pages forbids", () => {
    const built = vi.fn()
    vi.stubGlobal("Function", built)
    expect(z.object({ name: z.string().min(1) }).safeParse({ name: "" }).success).toBe(false)
    expect(built).not.toHaveBeenCalled()
  })
})
