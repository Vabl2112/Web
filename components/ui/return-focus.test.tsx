import { afterEach, describe, expect, it, vi } from "vitest"
import { placeAfterClosing } from "./return-focus"

/** As much of an element as the function looks at. */
const element = (over: Partial<{ isConnected: boolean; disabled: boolean; menu: string }> = {}) =>
  ({
    isConnected: over.isConnected ?? true,
    hasAttribute: () => over.disabled ?? false,
    closest: () => (over.menu ? { getAttribute: () => over.menu } : null),
  }) as unknown as HTMLElement

afterEach(() => vi.unstubAllGlobals())

describe("placeAfterClosing", () => {
  const content = element()
  const more = element()
  const known: Record<string, HTMLElement> = { content, more }
  const open = () => vi.stubGlobal("document", { getElementById: (id: string) => known[id] ?? null })

  it("is what opened the window, or the button of the menu that held it", () => {
    open()
    const button = element()
    expect(placeAfterClosing(button)).toBe(button)
    expect(placeAfterClosing(element({ menu: "more", isConnected: false }))).toBe(more)
  })

  it("is the content of the page when that is gone or cannot take the focus, and nothing when it is not known", () => {
    open()
    expect(placeAfterClosing(element({ isConnected: false }))).toBe(content)
    expect(placeAfterClosing(element({ disabled: true }))).toBe(content)
    expect(placeAfterClosing(element({ menu: "unknown" }))).toBe(content)
    expect(placeAfterClosing(null)).toBeNull()
  })
})
