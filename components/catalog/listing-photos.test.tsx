import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { ListingPhotos } from "./listing-photos"

const photo = (name: string) => ({ width: 1280, height: 960, variants: [{ width: 640, url: `https://media.example.org/m/${name}/640.webp` }] })

describe("ListingPhotos", () => {
  it("makes every photo a button that opens it on the whole screen, the first one large (ADR 0035)", () => {
    const html = renderToStaticMarkup(<ListingPhotos photos={[photo("a"), photo("b"), photo("c")]} title="Кружка" />)

    expect(html.match(/<button /g)).toHaveLength(3)
    expect(html).toContain('aria-label="Открыть фото «Кружка» на весь экран"')
    expect(html).toContain('aria-label="Открыть фото 3 из 3"')
    expect(html).toContain('alt="Кружка"')
  })

  it("draws nothing for a listing without photos", () => {
    expect(renderToStaticMarkup(<ListingPhotos photos={[]} title="Кружка" />)).toBe("")
  })
})
