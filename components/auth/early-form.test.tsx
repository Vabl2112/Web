import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { EarlyForm, keepTyped, useCodeReady } from "./early-form"

/** What react-hook-form does with a field it meets for the first time: its default goes into the element. */
const registered = (byDefault: string) => ({
  name: "email" as const,
  onBlur: vi.fn(),
  onChange: vi.fn(async () => {}),
  ref: vi.fn((element: { value: string } | null) => {
    if (element) element.value = byDefault
  }),
})

describe("keepTyped", () => {
  it("keeps what was typed before the code arrived and tells the form about it", () => {
    const field = registered("")
    const element = { name: "email", value: "a@example.org" }
    keepTyped(field).ref(element)
    expect(element.value).toBe("a@example.org")
    expect(field.onChange).toHaveBeenCalledWith({ target: element, type: "change" })
  })

  it("leaves an untouched field and a field that goes away to the form", () => {
    const field = registered("the default")
    const element = { name: "email", value: "" }
    keepTyped(field).ref(element)
    keepTyped(field).ref(null)
    expect(element.value).toBe("the default")
    expect(field.ref).toHaveBeenLastCalledWith(null)
    expect(field.onChange).not.toHaveBeenCalled()
  })
})

describe("the form that the server draws", () => {
  function Form() {
    return (
      <EarlyForm>
        <button type="submit" disabled={!useCodeReady()} />
      </EarlyForm>
    )
  }

  it("cannot be sent yet and never puts its fields into the address", () => {
    const html = renderToStaticMarkup(<Form />)
    expect(html).toContain('method="post"')
    expect(html).toContain('disabled=""')
  })
})
