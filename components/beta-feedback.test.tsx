import { describe, expect, it } from "vitest"
import { feedbackBody } from "./beta-feedback"

describe("feedbackBody", () => {
  it("trims the text and the contact and keeps the page", () => {
    expect(feedbackBody("  Не работает  ", " anna@example.org ", "/creators/1")).toEqual({
      text: "Не работает",
      page: "/creators/1",
      contact: "anna@example.org",
    })
  })

  it("leaves out a contact that was not given", () => {
    expect(feedbackBody("Идея", "   ", "/")).toEqual({ text: "Идея", page: "/" })
  })

  it("says when it is a letter to the team, which is taken while the feedback is off (ADR 0083)", () => {
    expect(feedbackBody("За что?", "", "/login", "support")).toEqual({ text: "За что?", page: "/login", reason: "SUPPORT" })
  })
})
