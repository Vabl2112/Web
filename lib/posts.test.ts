import { describe, expect, it } from "vitest"
import {
  MAX_POST_PHOTOS,
  postDateText,
  postInputOf,
  postMessagePrefill,
  postPhotosProblem,
  postTextProblem,
  previewOfText,
  subscribersText,
  toggleListing,
} from "@/lib/posts"

const jpeg = { size: 1000, type: "image/jpeg" }

describe("the rules of a post (ADR 0025)", () => {
  it("needs 1 to 10 photos of the allowed kinds", () => {
    expect(postPhotosProblem([])).toBe("Добавьте хотя бы одно фото.")
    expect(postPhotosProblem([jpeg])).toBeNull()
    expect(postPhotosProblem(Array(MAX_POST_PHOTOS).fill(jpeg))).toBeNull()
    expect(postPhotosProblem(Array(MAX_POST_PHOTOS + 1).fill(jpeg))).toBe("Не больше 10 фото в посте.")
    expect(postPhotosProblem([jpeg, { size: 1000, type: "image/gif" }])).not.toBeNull()
  })

  it("takes a text up to 2000 characters, or none", () => {
    expect(postTextProblem("")).toBeNull()
    expect(postTextProblem("а".repeat(2000))).toBeNull()
    expect(postTextProblem("а".repeat(2001))).toBe("Текст длиннее 2000 символов.")
  })

  it("ties up to three listings and unties them", () => {
    expect(toggleListing([], "a")).toEqual(["a"])
    expect(toggleListing(["a", "b", "c"], "d")).toEqual(["a", "b", "c"])
    expect(toggleListing(["a", "b", "c"], "b")).toEqual(["a", "c"])
  })

  it("sends no text for an empty one", () => {
    expect(postInputOf("  ", ["a"])).toEqual({ listingIds: ["a"] })
    expect(postInputOf(" Новые кружки ", [])).toEqual({ text: "Новые кружки", listingIds: [] })
  })
})

describe("a post on a card", () => {
  it("shows a long text up to a word, with the mark that there is more", () => {
    expect(previewOfText("Короткий текст")).toEqual({ shown: "Короткий текст", cut: false })
    const long = "слово ".repeat(40)
    const preview = previewOfText(long)
    expect(preview.cut).toBe(true)
    expect(preview.shown.endsWith("слово…")).toBe(true)
    expect(preview.shown.length).toBeLessThanOrEqual(141)
  })

  it("starts the first message with the beginning of the post", () => {
    expect(postMessagePrefill(undefined)).toBe("Здравствуйте! Пишу по поводу вашего поста.")
    expect(postMessagePrefill("Новые\nкружки")).toBe("Здравствуйте! Пишу по поводу вашего поста «Новые кружки».")
  })

  it("counts the subscribers in Russian", () => {
    expect(subscribersText(1)).toBe("1 подписчик")
    expect(subscribersText(3)).toBe("3 подписчика")
    expect(subscribersText(37)).toBe("37 подписчиков")
  })

  it("dates a post without the year of this year", () => {
    const now = new Date("2026-12-04T12:00:00Z")
    expect(postDateText("2026-12-01T10:00:00Z", now)).toBe("1 декабря")
    expect(postDateText("2025-03-08T10:00:00Z", now)).toBe("8 марта 2025 г.")
  })
})
