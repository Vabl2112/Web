import { describe, expect, it } from "vitest"
import { decisionText } from "./decisions"

describe("decisionText (ADR 0066)", () => {
  it("tells the mark that an administrator took away from the one lost with the name", () => {
    expect(decisionText({ action: "UNVERIFY_CREATOR", own: false })).toBe("Снята отметка «Проверен»")
    expect(decisionText({ action: "UNVERIFY_CREATOR", own: true })).toBe("Отметка «Проверен» снята: мастер сменил название витрины")
    expect(decisionText({ action: "REJECT_CREATOR", own: false })).toBe("Витрина отклонена")
  })
})
