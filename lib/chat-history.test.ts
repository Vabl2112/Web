import { describe, expect, it } from "vitest"
import { chatEntryOf, stateWithChat } from "./chat-history"

describe("chatEntryOf", () => {
  it("reads what was written, beside the keys of the router", () => {
    expect(chatEntryOf({ __NA: true, ...stateWithChat({ conversationId: "c1", depth: 2 }) })).toEqual({ conversationId: "c1", depth: 2 })
    expect(chatEntryOf(stateWithChat({ conversationId: null, depth: 1 }))).toEqual({ conversationId: null, depth: 1 })
  })

  it("says nothing for an entry without the chat or with something else in its place", () => {
    for (const state of [null, undefined, {}, { __NA: true }, { eggChat: "open" }, { eggChat: null }, { eggChat: { conversationId: "c1" } }]) {
      expect(chatEntryOf(state)).toBeNull()
    }
  })
})
