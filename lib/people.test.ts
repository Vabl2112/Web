import { describe, expect, it } from "vitest"
import { nobodyText, peopleQueryOf } from "@/lib/people"

describe("the search of people", () => {
  it("asks for nothing until the text without the spaces around it has two characters", () => {
    expect(peopleQueryOf("")).toBeUndefined()
    expect(peopleQueryOf(" a ")).toBeUndefined()
    expect(peopleQueryOf(" an ")).toBe("an")
  })

  it("says why the list is empty", () => {
    expect(nobodyText("anna", false)).toContain("Никого не нашлось")
    expect(nobodyText("anna", true)).toContain("Среди приостановленных")
    expect(nobodyText(undefined, true)).toBe("Приостановленных аккаунтов нет.")
  })
})
