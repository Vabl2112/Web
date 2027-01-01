import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

const css = readFileSync(fileURLToPath(new URL("./globals.css", import.meta.url)), "utf8")

type Color = [lightness: number, chroma: number, hue: number]

/** The colours of a block such as `.dark { --card: oklch(0.2 0 0); }` by their names. */
function colorsOf(selector: string): Map<string, Color> {
  const start = css.indexOf(`\n${selector} {`)
  const block = css.slice(start, css.indexOf("}", start))
  return new Map([...block.matchAll(/--([\w-]+): oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)/g)].map((m) => [m[1], [Number(m[2]), Number(m[3]), Number(m[4])]]))
}

/** The relative luminance of WCAG: oklch to linear sRGB (https://bottosson.github.io/posts/oklab/), then the weighted sum. */
function luminance([lightness, chroma, hue]: Color): number {
  const a = chroma * Math.cos((hue * Math.PI) / 180)
  const b = chroma * Math.sin((hue * Math.PI) / 180)
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3
  const inGamut = (value: number) => Math.min(1, Math.max(0, value))
  const red = inGamut(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)
  const green = inGamut(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)
  const blue = inGamut(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

function contrast(one: Color, other: Color): number {
  const [light, dark] = [luminance(one), luminance(other)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

/** A text and the surfaces it is written on. */
const TEXTS: [text: string, surfaces: string[]][] = [
  ["foreground", ["background", "card", "popover", "muted", "secondary", "accent"]],
  ["muted-foreground", ["background", "card", "popover", "muted", "secondary", "accent"]],
  ["destructive", ["background", "card", "popover", "muted", "accent"]],
  ["card-foreground", ["card"]],
  ["popover-foreground", ["popover"]],
  ["primary-foreground", ["primary"]],
  ["secondary-foreground", ["secondary"]],
  ["accent-foreground", ["accent"]],
  ["panel-foreground", ["panel"]],
  ["bubble-foreground", ["bubble"]],
]

describe.each([":root", ".dark"])("the colours of %s", (selector) => {
  const colors = colorsOf(selector)
  const color = (name: string): Color => {
    const found = colors.get(name)
    if (!found) throw new Error(`${selector} has no --${name}`)
    return found
  }

  it.each(TEXTS)("%s is readable (WCAG AA, 4.5:1)", (text, surfaces) => {
    for (const surface of surfaces) expect(contrast(color(text), color(surface)), `${text} on ${surface}`).toBeGreaterThanOrEqual(4.5)
  })

  it("the bars of the charts are seen on a card (3:1)", () => {
    for (const bar of ["chart-1", "chart-2"]) expect(contrast(color(bar), color("card")), bar).toBeGreaterThanOrEqual(3)
  })
})

describe("the dark theme", () => {
  it("has every colour of the light one", () => {
    expect([...colorsOf(".dark").keys()].sort()).toEqual([...colorsOf(":root").keys()].sort())
  })

  it("makes a higher surface lighter", () => {
    const dark = colorsOf(".dark")
    const steps = ["background", "card", "popover"].map((name) => dark.get(name)?.[0])
    expect(steps).toEqual([...steps].sort())
  })
})
