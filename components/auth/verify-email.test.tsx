import { describe, expect, it } from "vitest"
import { codeOf } from "./verify-email"

describe("codeOf", () => {
  it("keeps the digits of what was typed or pasted, at most six", () => {
    expect(codeOf("042 917")).toBe("042917")
    expect(codeOf("код: 04-29-17")).toBe("042917")
    expect(codeOf("1234567")).toBe("123456")
    expect(codeOf("abc")).toBe("")
  })
})
