import { beforeEach, describe, expect, it, vi } from "vitest"
import { ApiError } from "@/lib/api/errors"
import { addressKey, pageFrom, readAddress } from "./catalog-page"

const TABLEWARE = { id: "0192f1c6-1111-7000-8000-000000000011", slug: "tableware", name: "Посуда" }
const CERAMICS = { id: "0192f1c6-1111-7000-8000-000000000001", slug: "ceramics", name: "Керамика", children: [TABLEWARE], features: [] }
const HIDDEN = "0192f1c6-1111-7000-8000-0000000000ff"

const { GET } = vi.hoisted(() => ({ GET: vi.fn() }))
vi.mock("@/lib/api/server", () => ({ serverApi: { GET } }))
// Next leaves a page by throwing; the errors here say where to.
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("404")
  },
  redirect: (to: string) => {
    throw new Error(`307 ${to}`)
  },
  permanentRedirect: (to: string) => {
    throw new Error(`308 ${to}`)
  },
}))

const read = async (section: string, category: string[], search: Record<string, string> = {}) =>
  readAddress(section, await addressKey({ params: Promise.resolve({ category }), searchParams: Promise.resolve(search) }))

beforeEach(() => {
  GET.mockResolvedValue({ data: { items: [CERAMICS] }, response: { ok: true, status: 200 } })
})

describe("readAddress (ADR 0051)", () => {
  it("finds the category of the path and keeps the filters and the place in the list", async () => {
    const { query, cursor } = await read("/listings", ["ceramics", "tableware"], { type: "SERVICE", cursor: "abc" })

    expect(query).toMatchObject({ category: { id: CERAMICS.id, slug: "ceramics" }, subcategory: { id: TABLEWARE.id }, type: "SERVICE" })
    expect(cursor).toBe("abc")
  })

  it("has no page for a slug nobody has", async () => {
    await expect(read("/listings", ["wood"])).rejects.toThrow("404")
    await expect(read("/listings", ["ceramics", "wood"])).rejects.toThrow("404")
  })

  it("sends an old link to the new address for good, with the other filters", async () => {
    await expect(read("/listings", [], { categoryId: CERAMICS.id, subcategoryId: TABLEWARE.id, q: "x" })).rejects.toThrow("308 /listings/category/ceramics/tableware?q=x")
    await expect(read("/creators", [], { categoryId: CERAMICS.id, sort: "RATING" })).rejects.toThrow("308 /creators/category/ceramics?sort=RATING")
    await expect(read("/listings", ["ceramics"], { subcategoryId: TABLEWARE.id })).rejects.toThrow("308 /listings/category/ceramics/tableware")
  })

  it("leaves a link to a hidden category as it is", async () => {
    expect((await read("/creators", [], { categoryId: HIDDEN })).query).toEqual({ category: { id: HIDDEN } })
  })
})

describe("pageFrom", () => {
  const refused = () => Promise.reject(new ApiError(400, { type: "about:blank", title: "Bad cursor", status: 400, code: "VALIDATION_FAILED" }))

  it("leads from a cursor the API does not take to the start of the list", async () => {
    await expect(pageFrom("/creators", { query: { q: "x" }, cursor: "bad", categories: [] }, refused())).rejects.toThrow("307 /creators?q=x")
  })

  it("does not hide another failure", async () => {
    await expect(pageFrom("/creators", { query: {}, categories: [] }, refused())).rejects.toBeInstanceOf(ApiError)
  })
})
