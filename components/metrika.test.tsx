import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { METRIKA_CHOICE_KEY, METRIKA_SCRIPT, choiceRecord, earlyScript, parseChoice } from "@/lib/metrika"
import { Metrika, MetrikaSettings } from "./metrika"

/** Runs the script of the early banner against a page and a storage of its own; the second argument is what the browser kept. */
function runEarly(kept: string | null) {
  const attributes = new Set<string>()
  const storage = new Map<string, string>(kept === null ? [] : [[METRIKA_CHOICE_KEY, kept]])
  const page = {
    documentElement: { setAttribute: (name: string) => attributes.add(name) },
    click: (() => {}) as (event: unknown) => void,
    addEventListener: (_: string, listener: (event: unknown) => void) => (page.click = listener),
  }
  const localStorage = { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) }
  new Function("document", "localStorage", earlyScript())(page, localStorage)
  return { hidden: () => attributes.has("data-metrika-chosen"), click: page.click, kept: () => storage.get(METRIKA_CHOICE_KEY) ?? null }
}

describe("the early banner", () => {
  it("[AC-69] is hidden before the first paint for who has chosen, and stays for who has not", () => {
    expect(runEarly(choiceRecord("denied", new Date())).hidden()).toBe(true)
    expect(runEarly(choiceRecord("granted", new Date())).hidden()).toBe(true)
    expect(runEarly(null).hidden()).toBe(false)
    expect(runEarly("{broken").hidden()).toBe(false)
    // A choice for another version of the text is asked again.
    expect(runEarly(JSON.stringify({ choice: "granted", version: "metrika-2020-01" })).hidden()).toBe(false)
  })

  it("[AC-69] keeps a choice pressed before the code of the page has come, in the form the page reads", () => {
    const early = runEarly(null)

    early.click({ target: { closest: () => ({ getAttribute: () => "denied" }) } })

    expect(parseChoice(early.kept())).toBe("denied")
    expect(early.hidden()).toBe(true)
  })

  it("[AC-69] does not mind a click anywhere else", () => {
    const early = runEarly(null)

    early.click({ target: { closest: () => null } })

    expect(early.kept()).toBeNull()
    expect(early.hidden()).toBe(false)
  })
})

describe("Metrika", () => {
  it("[AC-69] draws nothing without a counter; with one the server draws the banner and nothing of the counter", () => {
    expect(renderToStaticMarkup(createElement(Metrika, { id: null }))).toBe("")

    const html = renderToStaticMarkup(createElement(Metrika, { id: 12345678 }))
    expect(html).toContain("Отказаться")
    expect(html).toContain("data-nosnippet")
    expect(html).not.toContain(METRIKA_SCRIPT)
    expect(html).not.toContain("12345678")
  })

  it("[AC-69] says on /privacy that the site has no counter", () => {
    expect(renderToStaticMarkup(createElement(MetrikaSettings, { id: null }))).toContain("Метрика на сайте не подключена")
    expect(renderToStaticMarkup(createElement(MetrikaSettings, { id: 12345678 }))).toBe("")
  })
})
