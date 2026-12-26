import { describe, expect, it } from "vitest"
import { guestFeedbackHint, noContactHint, replyProblem } from "@/lib/feedback"

describe("the hints above the feedback", () => {
  it("send a person where feedback comes from: an order, or a conversation while the orders are off", () => {
    expect(noContactHint({ messaging: true, orders: true })).toContain("«Оформить заказ» в переписке")
    expect(noContactHint({ messaging: true, orders: false })).toContain("напишите ему")
    expect(guestFeedbackHint({ messaging: true, orders: true }).goal).toBe("чтобы заказать")
    expect(guestFeedbackHint({ messaging: true, orders: false }).goal).toBe("чтобы написать ему")
  })

  it("name no conversation while the messages are off", () => {
    expect(noContactHint({ messaging: false, orders: true })).toMatch(/«Заказать» на позиции\.$/)
    expect(noContactHint({ messaging: false, orders: true })).not.toContain("переписк")
  })

  it("send nobody anywhere while both are off", () => {
    expect(noContactHint({ messaging: false, orders: false })).toContain("сейчас нельзя")
    expect(guestFeedbackHint({ messaging: false, orders: false })).toEqual({ text: noContactHint({ messaging: false, orders: false }) })
  })
})

describe("the answer of the master", () => {
  it("needs words and has a limit", () => {
    expect(replyProblem("  ")).toBe("Напишите ответ.")
    expect(replyProblem("x".repeat(1001))).toBe("Ответ длиннее 1000 символов.")
    expect(replyProblem(` ${"x".repeat(1000)} `)).toBeNull()
  })
})
