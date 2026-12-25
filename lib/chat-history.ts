/** Where the entry of the browser's history says that the chat window is open over the page. */
const KEY = "eggChat"

export interface ChatEntry {
  /** The conversation on the screen; `null` is the list of them. */
  conversationId: string | null
  /** How many entries of the chat stand in the history up to this one: the way back to the page under the window. */
  depth: number
}

/** What an entry of the history says about the chat; `null` for an entry without it. */
export function chatEntryOf(state: unknown): ChatEntry | null {
  const entry = (state as Record<string, unknown> | null)?.[KEY] as Partial<ChatEntry> | undefined
  if (typeof entry !== "object" || entry === null || typeof entry.depth !== "number") return null
  return { conversationId: typeof entry.conversationId === "string" ? entry.conversationId : null, depth: entry.depth }
}

/** The state of a new entry: the router of Next adds its own keys to it. */
export const stateWithChat = (entry: ChatEntry) => ({ [KEY]: entry })
