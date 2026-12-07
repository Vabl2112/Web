import { beforeEach, describe, expect, it, vi } from "vitest"
import robots from "./robots"
import sitemap from "./sitemap"

// The headers of the request and the API are the two things the files read; both are set by each test.
const { known, GET } = vi.hoisted(() => ({ known: new Map<string, string>(), GET: vi.fn() }))
vi.mock("next/headers", () => ({ headers: async () => ({ get: (name: string) => known.get(name) ?? null }) }))
vi.mock("@/lib/api/server", () => ({ serverApi: { GET } }))

const page = (ids: string[], nextCursor?: string) => ({ data: { items: ids.map((id) => ({ id })), nextCursor } })

beforeEach(() => {
  known.clear()
  known.set("host", "egg.example.org")
  GET.mockReset()
  vi.unstubAllEnvs()
})

describe("robots", () => {
  it("opens the public pages, closes the private ones and names the sitemap of the address the visitor reached", async () => {
    known.set("x-forwarded-proto", "https")

    const rules = await robots()

    expect(rules.sitemap).toBe("https://egg.example.org/sitemap.xml")
    expect(rules.rules).toMatchObject({ userAgent: "*", allow: "/" })
    expect(JSON.stringify(rules.rules)).toContain("/cabinet")
    expect(JSON.stringify(rules.rules)).toContain("/feed")
  })

  it("closes the whole demo on Vercel, which holds only test data", async () => {
    vi.stubEnv("VERCEL", "1")

    expect(await robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } })
  })
})

describe("sitemap", () => {
  it("lists the sections, every showcase and every listing, page after page", async () => {
    GET.mockImplementation(async (path: string, { params }: { params: { query: { cursor?: string } } }) => {
      if (path === "/v1/creators") return params.query.cursor === undefined ? page(["c1", "c2"], "next") : page(["c3"])
      return page(["l1"])
    })

    const urls = (await sitemap()).map((entry) => entry.url)

    expect(urls).toContain("https://egg.example.org/")
    expect(urls).toContain("https://egg.example.org/gallery")
    expect(urls).toEqual(expect.arrayContaining(["c1", "c2", "c3"].map((id) => `https://egg.example.org/creators/${id}`)))
    expect(urls).toContain("https://egg.example.org/listings/l1")
  })

  it("keeps what was read when the API fails, and uses http for a local run", async () => {
    known.set("host", "localhost:3000")
    GET.mockImplementation(async (path: string, { params }: { params: { query: { cursor?: string } } }) => {
      if (path === "/v1/listings") throw new Error("down")
      if (params.query.cursor === undefined) return page(["c1"], "next")
      throw new Error("down")
    })

    const urls = (await sitemap()).map((entry) => entry.url)

    expect(urls).toContain("http://localhost:3000/creators/c1")
    expect(urls.some((url) => url.includes("/listings/"))).toBe(false)
    expect(urls).toContain("http://localhost:3000/listings")
  })
})
