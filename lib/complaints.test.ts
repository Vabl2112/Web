import { describe, expect, it } from "vitest"
import { complaintBody, complaintProblem, parseComplaintState, targetHref } from "@/lib/complaints"

describe("complaints", () => {
  it("needs a reason, and a text for OTHER", () => {
    expect(complaintProblem(null, "")).toBe("Выберите причину.")
    expect(complaintProblem("OTHER", "   ")).toBe("Опишите, что не так.")
    expect(complaintProblem("OTHER", "Something")).toBeNull()
    expect(complaintProblem("SPAM", "")).toBeNull()
  })

  it("sends the text trimmed and only when there is one", () => {
    expect(complaintBody("LISTING", "id-1", "SPAM", "  ")).toEqual({ targetKind: "LISTING", targetId: "id-1", reason: "SPAM" })
    expect(complaintBody("POST", "id-2", "OTHER", "  Why  ")).toEqual({ targetKind: "POST", targetId: "id-2", reason: "OTHER", text: "Why" })
  })

  it("reads the list from the address, the open one by default", () => {
    expect(parseComplaintState("RESOLVED")).toBe("RESOLVED")
    expect(parseComplaintState("nonsense")).toBe("OPEN")
    expect(parseComplaintState(undefined)).toBe("OPEN")
  })

  it("links the showcase, the listing and the showcase of a post and the request of the board; a conversation stays closed", () => {
    expect(targetHref({ targetKind: "CREATOR", targetId: "c" })).toBe("/creators/c")
    expect(targetHref({ targetKind: "LISTING", targetId: "l" })).toBe("/listings/l")
    expect(targetHref({ targetKind: "POST", targetId: "p", creatorId: "c" })).toBe("/creators/c")
    expect(targetHref({ targetKind: "POST", targetId: "p" })).toBeNull()
    expect(targetHref({ targetKind: "CONVERSATION", targetId: "x" })).toBeNull()
    expect(targetHref({ targetKind: "TENDER", targetId: "t" })).toBe("/cabinet/tenders/t")
  })
})
