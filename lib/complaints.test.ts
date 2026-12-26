import { describe, expect, it } from "vitest"
import { type AdminComplaint, type AdminOrder, adminOrderSteps, complaintBody, complaintProblem, orderSidesOf, parseComplaintState, targetHref } from "@/lib/complaints"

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
    expect(targetHref({ targetKind: "FEEDBACK", targetId: "f", creatorId: "c" })).toBe("/creators/c#feedback")
    expect(targetHref({ targetKind: "FEEDBACK", targetId: "f" })).toBeNull()
  })
})

describe("the orders of the two people of a complaint (ADR 0063)", () => {
  const order: AdminOrder = {
    id: "o",
    state: "CANCELLED",
    reporterRole: "BUYER",
    text: "Две кружки.",
    currency: "RUB",
    createdAt: "2026-12-08T10:00:00Z",
    proposedAt: "2026-12-08T11:00:00Z",
    acceptedAt: "2026-12-08T12:00:00Z",
    closedAt: "2026-12-09T10:00:00Z",
    closedBy: "CREATOR",
    closeReason: "Нет глины.",
  }
  const person = (name: string): AdminComplaint["reporter"] => ({ id: name, email: `${name}@example.test`, name, status: "ACTIVE" })

  it("tells the steps and why the order ended", () => {
    expect(adminOrderSteps(order).map((step) => step.label)).toEqual(["Создан", "Мастер назвал цену", "В работе", "Отменён мастером"])
    expect(adminOrderSteps(order)[3]?.note).toBe("Нет глины.")
    expect(adminOrderSteps({ ...order, state: "REQUESTED", acceptedAt: undefined, closedAt: undefined, closedBy: undefined }).map((step) => step.label)).toEqual(["Создан", "Мастер назвал цену"])
  })

  it("names the buyer and the master, whoever of them has complained", () => {
    const complaint = { reporter: person("Анна"), accused: person("Борис") }
    expect(orderSidesOf(order, complaint)).toEqual({ buyer: "Анна", master: "Борис" })
    expect(orderSidesOf({ reporterRole: "CREATOR" }, complaint)).toEqual({ buyer: "Борис", master: "Анна" })
    expect(orderSidesOf(order, { reporter: person("Анна") })).toEqual({ buyer: "Анна", master: "аккаунт удалён" })
  })
})
