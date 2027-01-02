import { beforeEach, describe, expect, it, vi } from "vitest"
import robots from "./robots"
import sitemap from "./sitemap"

// The headers of the request and the API are the two things the files read; both are set by each test.
const { known, GET } = vi.hoisted(() => ({ known: new Map<string, string>(), GET: vi.fn() }))
vi.mock("next/headers", () => ({ headers: async () => ({ get: (name: string) => known.get(name) ?? null }) }))
vi.mock("@/lib/api/server", () => ({ serverApi: { GET } }))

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

describe("sitemap (ADR 0051)", () => {
  const CERAMICS = { id: "c1", slug: "ceramics", name: "Керамика", features: [], children: [{ id: "s1", slug: "tableware", name: "Посуда" }, { id: "s2", slug: "tiles", name: "Плитка" }] }
  const WOOD = { id: "c2", slug: "wood", name: "Дерево", features: [], children: [] }
  const content = {
    creators: [
      { id: "m1", categoryId: "c1", changedAt: "2026-12-01T10:00:00Z" },
      { id: "m2", categoryId: "c1", changedAt: "2026-12-05T10:00:00Z" },
    ],
    listings: [{ id: "l1", categoryId: "c1", subcategoryId: "s1", changedAt: "2026-12-03T10:00:00Z" }],
    workCategoryIds: ["c2"],
  }

  it("lists the sections, the categories that are not empty, the showcases and the listings with their last change", async () => {
    GET.mockImplementation(async (path: string) => ({ data: path === "/v1/sitemap" ? content : { items: [CERAMICS, WOOD] }, response: Response.json({}) }))

    const pages = new Map((await sitemap()).map((entry) => [entry.url.replace("https://egg.example.org", ""), entry.lastModified]))

    expect(pages.get("/creators/m1")).toBe("2026-12-01T10:00:00Z")
    expect(pages.get("/listings/l1")).toBe("2026-12-03T10:00:00Z")
    // A list is as new as the newest thing in it.
    expect(pages.get("/")).toBe("2026-12-05T10:00:00Z")
    expect(pages.get("/creators/category/ceramics")).toBe("2026-12-05T10:00:00Z")
    expect(pages.get("/listings/category/ceramics/tableware")).toBe("2026-12-03T10:00:00Z")
    expect([...pages.keys()].filter((path) => path.includes("/category/")).sort()).toEqual([
      "/creators/category/ceramics",
      "/gallery/category/wood",
      "/listings/category/ceramics",
      "/listings/category/ceramics/tableware",
    ])
  })

  it("lists the sections of an empty site, and uses http for a local run", async () => {
    known.set("host", "localhost:3000")
    GET.mockImplementation(async (path: string) => ({ data: path === "/v1/sitemap" ? { creators: [], listings: [], workCategoryIds: [] } : { items: [] }, response: Response.json({}) }))

    const urls = (await sitemap()).map((entry) => entry.url)

    expect(urls).toEqual(["/", "/creators", "/listings", "/gallery", "/terms", "/privacy"].map((path) => `http://localhost:3000${path}`))
  })

  it("is an error while the API fails, and not a map that says the other pages are gone (ADR 0089)", async () => {
    GET.mockRejectedValue(new Error("down"))
    await expect(sitemap()).rejects.toThrow("down")

    GET.mockImplementation(async () => ({ error: { code: "SERVICE_BUSY" }, response: new Response(null, { status: 503 }) }))
    await expect(sitemap()).rejects.toMatchObject({ status: 503 })
  })
})
