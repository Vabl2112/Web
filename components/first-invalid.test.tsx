import { describe, expect, it } from "vitest"
import { firstInvalid } from "./first-invalid"

/** As much of an element as the function looks at. */
const element = (over: { control?: boolean; inside?: HTMLElement | null } = {}) =>
  ({ matches: () => over.control ?? false, querySelector: () => over.inside ?? null }) as unknown as HTMLElement

describe("firstInvalid", () => {
  it("is the field with the mistake itself", () => {
    const field = element({ control: true })
    expect(firstInvalid(element({ inside: field }))).toBe(field)
  })

  it("is the first control of a group, which cannot take the focus itself", () => {
    const radio = element({ control: true })
    expect(firstInvalid(element({ inside: element({ inside: radio }) }))).toBe(radio)
  })

  it("is nothing in a form without mistakes", () => {
    expect(firstInvalid(element())).toBeNull()
  })
})
