import { describe, expect, it } from "vitest"
import { NOTHING_SENT, keyFor, withKey } from "./creation-key"

describe("keyFor", () => {
  let made = 0
  const next = () => `key-${++made}`

  it("keeps the key while the same is sent and takes a new one for a change", () => {
    const first = keyFor(NOTHING_SENT, { title: "Кружка" }, next)
    expect(keyFor(first, { title: "Кружка" }, next)).toBe(first)

    const changed = keyFor(first, { title: "Кружка синяя" }, next)
    expect(changed.key).not.toBe(first.key)
    expect(withKey(changed.key)).toEqual({ "Idempotency-Key": changed.key })
  })
})
