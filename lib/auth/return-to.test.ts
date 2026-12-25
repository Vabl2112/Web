import { describe, expect, it } from "vitest"
import { keptPath } from "./return-to"

const NOW = Date.UTC(2026, 11, 25)
const HOUR = 60 * 60 * 1000
const kept = (path: unknown, at: unknown = NOW - HOUR) => JSON.stringify({ path, at })

describe("keptPath", () => {
  it("gives the path back while the link of the letter lives", () => {
    expect(keptPath(kept("/creators/1?order=1"), NOW)).toBe("/creators/1?order=1")
    expect(keptPath(kept("/creators/1", NOW - 25 * HOUR), NOW)).toBe("/")
  })

  it("trusts nothing else that lies there", () => {
    for (const text of [null, "", "{", "null", "[]", "7", kept(5), kept("/creators/1", "yesterday"), kept("https://evil.example"), kept("/.//evil.example")]) {
      expect(keptPath(text, NOW), String(text)).toBe("/")
    }
  })
})
