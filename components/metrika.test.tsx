import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { Metrika, MetrikaSettings } from "./metrika"

describe("Metrika", () => {
  it("[AC-69] draws nothing without a counter and nothing on the server, where the choice is not known", () => {
    expect(renderToStaticMarkup(createElement(Metrika, { id: null }))).toBe("")
    expect(renderToStaticMarkup(createElement(Metrika, { id: 12345678 }))).toBe("")
  })

  it("[AC-69] says on /privacy that the site has no counter", () => {
    expect(renderToStaticMarkup(createElement(MetrikaSettings, { id: null }))).toContain("Метрика на сайте не подключена")
    expect(renderToStaticMarkup(createElement(MetrikaSettings, { id: 12345678 }))).toBe("")
  })
})
