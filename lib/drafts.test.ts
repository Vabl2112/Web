import { beforeEach, describe, expect, it, vi } from "vitest"
import { draftKey, dropDraft, forgetDrafts, keepDraft, readDraft } from "./drafts"

/** A storage of the browser as far as the drafts need it: the keys are its own properties. */
function storage(): Storage {
  const methods = {
    getItem(this: Record<string, string>, key: string) {
      return this[key] ?? null
    },
    setItem(this: Record<string, string>, key: string, value: string) {
      this[key] = value
    },
    removeItem(this: Record<string, string>, key: string) {
      delete this[key]
    },
  }
  return Object.create(methods) as Storage
}

const BLANK = { text: "", price: "" }

describe("drafts", () => {
  beforeEach(() => vi.stubGlobal("window", { sessionStorage: storage() }))

  it("gives back what was typed, to the same person and the same place only", () => {
    const key = draftKey("anna", "order:1")
    keepDraft(key, { text: "Две кружки", price: "" }, BLANK)

    expect(readDraft(key, BLANK)).toEqual({ text: "Две кружки", price: "" })
    expect(readDraft(draftKey("boris", "order:1"), BLANK)).toBeNull()
    expect(readDraft(draftKey("anna", "order:2"), BLANK)).toBeNull()
  })

  it("has no draft of a form that is as it was, and none after it is sent", () => {
    const key = draftKey("anna", "order:1")
    keepDraft(key, { text: "Две", price: "" }, BLANK)
    keepDraft(key, { text: "", price: "" }, BLANK)
    expect(readDraft(key, BLANK)).toBeNull()

    keepDraft(key, { text: "Две", price: "" }, BLANK)
    dropDraft(key)
    expect(readDraft(key, BLANK)).toBeNull()
  })

  it("fills in a field the form did not have, and leaves alone what is not a draft of this form", () => {
    const key = draftKey("anna", "order:1")
    keepDraft(key, { text: "Две" }, { text: "" })
    expect(readDraft(key, BLANK)).toEqual({ text: "Две", price: "" })

    window.sessionStorage.setItem(key, "{")
    expect(readDraft(key, BLANK)).toBeNull()
    window.sessionStorage.setItem(key, JSON.stringify("Две"))
    expect(readDraft(key, BLANK)).toBeNull()
    window.sessionStorage.setItem(key, JSON.stringify({ value: "Две", base: "" }))
    expect(readDraft(key, BLANK)).toBeNull()
  })

  it("fits a draft of the version before into the form of this one", () => {
    const key = draftKey("anna", "tender")
    const before = { form: { title: "", size: "" }, city: null, tags: "" }
    keepDraft(key, { form: { title: "Ваза", size: "30" }, city: { id: "1" }, tags: "глина" }, before as unknown)
    // This version asks for the material too, keeps the size as a list and the tags as a list.
    const now = { form: { title: "", size: [] as string[], material: "" }, city: null, tags: [] as string[] }
    expect(readDraft(key, now)).toEqual({ form: { title: "Ваза", size: [], material: "" }, city: { id: "1" }, tags: [] })
  })

  it("keeps what the person has taken away, and the entries of a list by names", () => {
    const key = draftKey("anna", "listing:2")
    const stored = { city: { id: "1" } as { id: string } | null, features: {} as Record<string, string> }
    keepDraft(key, { city: null, features: { glaze: "синяя" } }, stored)
    expect(readDraft(key, stored)).toEqual({ city: null, features: { glaze: "синяя" } })
  })

  it("does not bring back what was changed on another device while the draft lay here", () => {
    const key = draftKey("anna", "listing:1")
    const opened = { title: "Кружка", price: "2500" }
    keepDraft(key, { title: "Кружка синяя", price: "2500" }, opened)

    expect(readDraft(key, { title: "Кружка", price: "9900" })).toEqual({ title: "Кружка синяя", price: "9900" })
    expect(readDraft(key, { title: "Кружка синяя", price: "9900" })).toBeNull()
  })

  it("forgets every draft of the person who leaves, and nothing else", () => {
    keepDraft(draftKey("anna", "chat:1"), "Здравствуйте", "")
    window.sessionStorage.setItem("other", "1")
    forgetDrafts()
    expect(readDraft(draftKey("anna", "chat:1"), "")).toBeNull()
    expect(window.sessionStorage.getItem("other")).toBe("1")
  })

  it("does without a storage that is off", () => {
    vi.stubGlobal("window", {
      get sessionStorage(): Storage {
        throw new Error("SecurityError")
      },
    })
    keepDraft("egg-draft:a:b", "x", "")
    expect(readDraft("egg-draft:a:b", "")).toBeNull()
    dropDraft("egg-draft:a:b")
    forgetDrafts()
  })
})
