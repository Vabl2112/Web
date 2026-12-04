import { describe, expect, it } from "vitest"
import { masterHomeOf } from "./signed-in-home"

const ID = "0192f1c6-1111-7000-8000-000000000001"

describe("masterHomeOf", () => {
  it("sends a master to the showcase the public sees", () => {
    expect(masterHomeOf({ id: ID, status: "PUBLISHED", suspensionReasons: [] })).toBe(`/creators/${ID}`)
  })

  it("sends a master to the cabinet while the public cannot see the showcase", () => {
    for (const status of ["DRAFT", "PENDING_REVIEW", "REJECTED", "WITHDRAWN"]) {
      expect(masterHomeOf({ id: ID, status, suspensionReasons: [] })).toBe("/cabinet")
    }
    expect(masterHomeOf({ id: ID, status: "PUBLISHED", suspensionReasons: ["ADMIN"] })).toBe("/cabinet")
  })
})
