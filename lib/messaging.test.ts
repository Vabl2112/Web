import { describe, expect, it } from "vitest"
import {
  type Conversation,
  type Message,
  MAX_MESSAGE_LENGTH,
  counterpartName,
  cursorAfterSend,
  formatMessageMoment,
  formatMessageTime,
  lastIncomingSeqOf,
  lastSeqOf,
  pageStart,
  mergeMessages,
  messageContent,
  messageProblem,
  messageSnippet,
  removedPhotosText,
  withOlder,
} from "./messaging"

const message = (seq: number, mine = false, text = `m${seq}`): Message => ({ id: `id${seq}`, seq, mine, text, createdAt: "2026-11-01T10:00:00Z" })

describe("mergeMessages", () => {
  it("adds the new messages after the ones we have", () => {
    expect(mergeMessages([message(1), message(2)], [message(3)]).map((m) => m.seq)).toEqual([1, 2, 3])
  })

  it("keeps a message that came twice once, the later copy winning", () => {
    const merged = mergeMessages([message(1), message(2, true, "old")], [message(2, true, "new")])

    expect(merged).toHaveLength(2)
    expect(merged[1]?.text).toBe("new")
  })

  it("puts the messages in order of seq whatever the order they came in", () => {
    expect(mergeMessages([message(3)], [message(2), message(1)]).map((m) => m.seq)).toEqual([1, 2, 3])
  })

  it("does not change the lists it was given", () => {
    const current = [message(1)]

    mergeMessages(current, [message(2)])

    expect(current).toHaveLength(1)
  })
})

const conversation = (id: string): Conversation => ({ id }) as Conversation

describe("withOlder", () => {
  it("puts the older pages after the first one", () => {
    expect(withOlder([conversation("a"), conversation("b")], [conversation("c")]).map((c) => c.id)).toEqual(["a", "b", "c"])
  })

  it("keeps a conversation that moved up to the first page once, where the first page has it", () => {
    // the person read page two, then a message in "c" made it the newest and the first page was read again
    expect(withOlder([conversation("c"), conversation("a")], [conversation("b"), conversation("c")]).map((c) => c.id)).toEqual(["c", "a", "b"])
  })

  it("is the first page alone when nothing older was asked for", () => {
    expect(withOlder([conversation("a")], []).map((c) => c.id)).toEqual(["a"])
  })
})

describe("cursorAfterSend", () => {
  it("moves the cursor to the sent message when it is the very next number", () => {
    expect(cursorAfterSend(5, 6)).toEqual({ cursor: 6, gap: false })
  })

  it("keeps the cursor when a message of the other side was stored in between, so the next poll fetches it", () => {
    // the thread had 1..5, the creator wrote 6, then the buyer's own message came back as 7
    expect(cursorAfterSend(5, 7)).toEqual({ cursor: 5, gap: true })
    expect(cursorAfterSend(0, 3)).toEqual({ cursor: 0, gap: true })
  })

  it("keeps the cursor for a number that was already seen", () => {
    expect(cursorAfterSend(5, 5)).toEqual({ cursor: 5, gap: true })
  })
})

describe("lastSeqOf and lastIncomingSeqOf", () => {
  it("find the newest message and the newest one of the other side", () => {
    const messages = [message(1), message(2, true), message(3, true)]

    expect(lastSeqOf(messages)).toBe(3)
    expect(lastIncomingSeqOf(messages)).toBe(1)
  })

  it("are 0 for no messages and for no messages of the other side", () => {
    expect(lastSeqOf([])).toBe(0)
    expect(lastIncomingSeqOf([message(1, true)])).toBe(0)
  })
})

describe("counterpartName", () => {
  it("is the name, and 'deleted user' for a deleted account", () => {
    expect(counterpartName({ name: "Анна", deleted: false })).toBe("Анна")
    expect(counterpartName({ deleted: true })).toBe("Удалённый пользователь")
    expect(counterpartName({ name: "Анна", deleted: true })).toBe("Удалённый пользователь")
    expect(counterpartName({ deleted: false })).toBe("Без имени")
  })
})

describe("messageProblem", () => {
  it("refuses an empty or blank text and a text over the limit", () => {
    expect(messageProblem("")).toBe("Введите сообщение.")
    expect(messageProblem("  \n ")).toBe("Введите сообщение.")
    expect(messageProblem("я".repeat(MAX_MESSAGE_LENGTH + 1))).not.toBeNull()
  })

  it("takes a text up to the limit", () => {
    expect(messageProblem("Привет")).toBeNull()
    expect(messageProblem("я".repeat(MAX_MESSAGE_LENGTH))).toBeNull()
  })

  it("needs no words when there are photos (AC-76)", () => {
    expect(messageProblem("  ", 1)).toBeNull()
    expect(messageProblem("я".repeat(MAX_MESSAGE_LENGTH + 1), 1)).not.toBeNull()
  })
})

describe("formatMessageTime", () => {
  const now = new Date("2026-11-08T12:00:00Z")

  it("shows the hour for a message of today", () => {
    expect(formatMessageTime("2026-11-08T09:05:00Z", now, "UTC")).toBe("09:05")
  })

  it("shows the day and the month for an earlier message", () => {
    expect(formatMessageTime("2026-11-02T09:05:00Z", now, "UTC")).toMatch(/^2 ноя[^\d]*$/)
  })

  it("adds the year where the day alone would be taken for a later one", () => {
    expect(formatMessageTime("2025-12-30T09:05:00Z", now, "UTC")).toMatch(/^30 дек.* 2025/)
    expect(formatMessageTime("2026-12-31T09:05:00Z", new Date("2027-01-02T12:00:00Z"), "UTC")).toMatch(/^31 дек[^\d]*$/)
  })

  it("keeps the hour of every message in a conversation", () => {
    expect(formatMessageMoment("2026-11-08T09:05:00Z", now, "UTC")).toBe("09:05")
    expect(formatMessageMoment("2026-11-07T23:05:00Z", now, "UTC")).toMatch(/^7 нояб\.?, 23:05$/)
    expect(formatMessageMoment("2026-11-07T23:05:00Z", now, "Europe/Moscow")).toBe("02:05")
  })
})

describe("messageContent (AC-76)", () => {
  it("leaves out the part that is empty", () => {
    expect(messageContent("  Привет ", [], "c1")).toEqual({ text: "Привет", clientMessageId: "c1" })
    expect(messageContent(" \n", ["p1", "p2"], "c1")).toEqual({ photoMediaIds: ["p1", "p2"], clientMessageId: "c1" })
    expect(messageContent("Вот", ["p1"], "c1")).toEqual({ text: "Вот", photoMediaIds: ["p1"], clientMessageId: "c1" })
  })
})

describe("messageSnippet (AC-76)", () => {
  const photo = { width: 100, height: 100, variants: [] }

  it("is the beginning of the text, whatever else the message has", () => {
    expect(messageSnippet({ text: "Привет", photos: [photo] })).toBe("Привет")
    expect(messageSnippet({ text: "я".repeat(200) })).toBe(`${"я".repeat(90)}…`)
  })

  it("says that there are photos, or that they are gone", () => {
    expect(messageSnippet({ text: "", photos: [photo] })).toBe("Фото")
    expect(messageSnippet({ text: "", photos: [photo, photo, photo] })).toBe("Фото (3)")
    expect(messageSnippet({ text: "", removedPhotos: 1 })).toBe("Фото удалено")
    expect(removedPhotosText(2)).toBe("Фото удалены (2)")
  })
})

describe("pageStart", () => {
  it("opens a conversation at its last page and goes back a page at a time to the beginning", () => {
    expect(pageStart(0)).toBe(0)
    expect(pageStart(50)).toBe(0)
    expect(pageStart(51)).toBe(1)
    expect(pageStart(1200)).toBe(1150)
    expect(pageStart(pageStart(120))).toBe(20)
  })
})
