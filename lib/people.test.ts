import { describe, expect, it } from "vitest"
import { nobodyText, peopleQueryOf, tooShortText } from "@/lib/people"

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

describe("tooShortText", () => {
  it("asks for more after one character only", () => {
    expect(tooShortText("")).toBeNull()
    expect(tooShortText("  ")).toBeNull()
    expect(tooShortText(" и ")).toBe("Введите хотя бы 2 знака.")
    expect(tooShortText("ив")).toBeNull()
  })
})
