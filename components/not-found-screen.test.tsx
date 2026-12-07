import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { NotFoundScreen } from "./not-found-screen"

// The header reads the session and the router; the page is checked without it.
vi.mock("@/components/header", () => ({ Header: () => null }))

describe("NotFoundScreen", () => {
  it("says the page is not found and leads to the front page and to the sections", () => {
    const html = renderToStaticMarkup(<NotFoundScreen signedIn={false} />)

    expect(html).toContain("404")
    expect(html).toContain("Страница не найдена")
    for (const href of ["/", "/creators", "/listings", "/gallery"]) expect(html).toContain(`href="${href}"`)
  })

  it("gives a guest the links to sign in in the footer, and a signed-in person none", () => {
    expect(renderToStaticMarkup(<NotFoundScreen signedIn={false} />)).toContain('href="/login"')
    const signedIn = renderToStaticMarkup(<NotFoundScreen signedIn />)
    expect(signedIn).not.toContain('href="/login"')
    expect(signedIn).not.toContain('href="/register"')
  })
})
