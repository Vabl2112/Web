import { describe, expect, it } from "vitest"
import { lengthNote } from "./length"

describe("lengthNote", () => {
  it("is quiet until the text is near the limit, then says what is left, then what is too many", () => {
    expect(lengthNote(0, 4000)).toBeNull()
    expect(lengthNote(3599, 4000)).toBeNull()
    expect(lengthNote(3600, 4000)).toBe("Осталось знаков: 400.")
    expect(lengthNote(4000, 4000)).toBe("Осталось знаков: 0.")
    expect(lengthNote(4120, 4000)?.replace(/\s/g, " ")).toBe("Лишних знаков: 120. Помещается 4 000.")
  })
})
