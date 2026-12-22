import { describe, expect, it } from "vitest"
import { leavesPage } from "@/lib/unsaved"

const HERE = "https://egg.test/admin/front-page"
const click = { button: 0, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false }
const link = (href: string, more: { target?: string; download?: string } = {}) => ({ href, target: "", download: "", ...more })

describe("leavesPage", () => {
  it("is a plain click on a link to another page", () => {
    expect(leavesPage(link("https://egg.test/admin/people"), click, HERE)).toBe(true)
    expect(leavesPage(link(`${HERE}?tab=2`), click, HERE)).toBe(true)
  })

  it("is not a place on the same page, another tab or a file", () => {
    expect(leavesPage(link(`${HERE}#hero`), click, HERE)).toBe(false)
    expect(leavesPage(link("https://egg.test/", { target: "_blank" }), click, HERE)).toBe(false)
    expect(leavesPage(link("https://egg.test/export.csv", { download: "export.csv" }), click, HERE)).toBe(false)
    expect(leavesPage(link("https://egg.test/"), { ...click, ctrlKey: true }, HERE)).toBe(false)
    expect(leavesPage(link("https://egg.test/"), { ...click, button: 1 }, HERE)).toBe(false)
  })
})
