import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { watchBack } from "./close-on-back"

/** The browser: it asks the watcher made last, and a watcher answers once. */
class Watcher {
  static all: Watcher[] = []
  onclose: (() => void) | null = null
  constructor() {
    Watcher.all.push(this)
  }
  destroy() {
    Watcher.all = Watcher.all.filter((one) => one !== this)
  }
}

/** The person presses «Назад»; whether a window took it, and not the page. */
function back(): boolean {
  const last = Watcher.all.at(-1)
  last?.destroy()
  last?.onclose?.()
  vi.runAllTimers()
  return last !== undefined
}

const keys: string[] = []
/** What Esc does to the windows, the last one first. */
let onEscape = () => {}

beforeEach(() => {
  Watcher.all = []
  keys.length = 0
  vi.useFakeTimers()
  vi.stubGlobal("window", { CloseWatcher: Watcher })
  vi.stubGlobal("KeyboardEvent", class { constructor(readonly type: string, readonly options: { key: string }) {} })
  vi.stubGlobal("document", { dispatchEvent: (event: { options: { key: string } }) => { keys.push(event.options.key); onEscape() } })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("watchBack", () => {
  it("closes the window as Esc does, and the next «Назад» is for the page", () => {
    let open = true
    onEscape = () => { open = false }
    const end = watchBack(() => open)
    expect(back()).toBe(true)
    expect(keys).toEqual(["Escape"])
    expect(back()).toBe(false)
    end()
  })

  it("stays with a window that has not closed: a list inside it went first, or it is busy", () => {
    onEscape = () => {}
    const end = watchBack(() => true)
    expect([back(), back()]).toEqual([true, true])
    end()
    expect(back()).toBe(false)
  })

  it("does not watch for what is closed, nor in a browser without watchers", () => {
    watchBack(() => false)
    expect(Watcher.all).toEqual([])
    vi.stubGlobal("window", {})
    expect(() => watchBack(() => true)()).not.toThrow()
  })
})
