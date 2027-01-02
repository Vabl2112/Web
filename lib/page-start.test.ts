import { describe, expect, it } from "vitest"
import { createApiClient } from "@/lib/api/client"
import { readPageStart } from "@/lib/page-start"

const ON = { messaging: true, siteFeedback: true, support: true, orders: true, tenders: true, push: true }
const OFF = { messaging: false, siteFeedback: false, support: false, orders: false, tenders: false, push: false }
const ID = "01a1da23-6869-7fe0-b6b4-f36b158e2b32"
const CATEGORY = "01a1da23-6869-7fe0-b6b4-f36b158e2b33"

const buyer = { "/v1/me": { roles: ["USER"] } }
const master = { "/v1/me": { roles: ["USER", "CREATOR"] }, "/v1/me/creator-profile": { status: "PUBLISHED" } }

/** The backend with [answers] by address; what is not there answers `404`. Every address that was asked for is noted. */
function backend(answers: Record<string, unknown>) {
  const asked: string[] = []
  const api = createApiClient({
    baseUrl: "http://backend",
    version: "1",
    hooks: { onLogin: () => {}, onOfferLogin: () => {}, onUpgrade: () => {} },
    currentPath: () => ({ pathname: "/", search: "" }),
    fetch: (async (request: Request) => {
      const { pathname, search } = new URL(request.url)
      asked.push(pathname + search)
      const answer = answers[pathname]
      if (answer instanceof Error) throw answer
      return answer === undefined ? Response.json({ code: "NOT_FOUND" }, { status: 404 }) : Response.json(answer)
    }) as typeof fetch,
  })
  return { api, asked }
}

describe("readPageStart", () => {
  it("asks for nothing more when nobody is signed in", async () => {
    const { api, asked } = backend({})

    expect(await readPageStart("/cabinet/orders", ON, api)).toEqual([])
    expect(asked).toEqual(["/v1/me"])
  })

  it("reads the person, the counters and the first page of the orders, a list under the key of its first page", async () => {
    const page = { items: [], nextCursor: null }
    const { api } = backend({ ...master, "/v1/me/inbox/summary": { unreadConversations: 1 }, "/v1/orders": page })
    const known = await readPageStart("/cabinet/orders?state=CLOSED", ON, api)

    expect(known).toContainEqual({ key: "session", data: master["/v1/me"] })
    expect(known).toContainEqual({ key: "my-creator-profile", data: { status: "PUBLISHED" } })
    expect(known).toContainEqual({ key: "inbox-summary", data: { unreadConversations: 1 } })
    expect(known).toContainEqual({ key: ["orders", "list", "CREATOR", "CLOSED", ""], data: page, list: true })
    // The counters of the orders were refused: the browser asks for them itself.
    expect(known.map(({ key }) => key)).not.toContain("order-counters")
  })

  it("shows a buyer what they ordered, whatever the address says", async () => {
    const { api, asked } = backend(buyer)
    await readPageStart("/cabinet/orders?role=CREATOR", ON, api)

    expect(asked).toContain("/v1/orders?role=BUYER&state=ACTIVE&limit=20")
    expect(asked).not.toContain("/v1/me/creator-profile")
  })

  it("asks for nothing of a feature that is off", async () => {
    const { api, asked } = backend(master)
    for (const path of ["/cabinet/orders", `/cabinet/orders/${ID}`, "/cabinet/tenders", `/cabinet/tenders/${ID}`, "/cabinet/account"]) await readPageStart(path, OFF, api)

    expect([...new Set(asked)].sort()).toEqual(["/v1/me", "/v1/me/creator-profile"])
  })

  it("reads the numbers for a published showcase and the steps for one that is not out yet", async () => {
    const published = backend(master)
    await readPageStart("/cabinet", OFF, published.api)
    expect(published.asked).toContain("/v1/me/statistics?weeks=4")
    expect(published.asked).not.toContain("/v1/me/portfolio-items")

    const draft = backend({ ...master, "/v1/me/creator-profile": { status: "DRAFT" } })
    await readPageStart("/cabinet", OFF, draft.api)
    expect(draft.asked).toContain("/v1/me/creator-profile/publication-checklist")
    expect(draft.asked).not.toContain("/v1/me/statistics?weeks=4")
  })

  it("reads one order or request by its id only", async () => {
    const { api, asked } = backend({ ...master, [`/v1/tenders/${ID}`]: { mine: true } })
    await readPageStart(`/cabinet/orders/${ID}`, ON, api)
    await readPageStart(`/cabinet/tenders/${ID}`, ON, api)
    await readPageStart("/cabinet/orders/..%2F..%2Fadmin", ON, api)

    expect(asked).toContain(`/v1/orders/${ID}`)
    // The answers to a request are for its author.
    expect(asked).toContain(`/v1/tenders/${ID}/bids?limit=20`)
    expect(asked.filter((path) => path.includes("admin"))).toEqual([])
  })

  it("reads the board by the filters of the address", async () => {
    const { api, asked } = backend(master)
    await readPageStart(`/cabinet/tenders?category=${CATEGORY}&cityId=${ID}`, ON, api)

    expect(asked).toContain("/v1/categories")
    expect(asked.some((path) => path.startsWith("/v1/tenders?") && path.includes(`cityId=${ID}`))).toBe(true)
  })

  it("reads the feed of a buyer for the city of the address, else for the one chosen last (ADR 0086)", async () => {
    const page = { items: [], nextCursor: null }
    const { api, asked } = backend({ ...buyer, "/v1/feed": page })

    expect(await readPageStart("/", OFF, api, CATEGORY)).toContainEqual({ key: `feed-${CATEGORY}`, data: page })
    expect(await readPageStart(`/feed?cityId=${ID}`, OFF, api, CATEGORY)).toContainEqual({ key: `feed-${ID}`, data: page })
    expect(await readPageStart("/feed", OFF, api)).toContainEqual({ key: "feed-all", data: page })
    expect(asked).toContain(`/v1/feed?cityId=${CATEGORY}&limit=20`)
  })

  it("reads for a master on the front page only where to send them, and the feed on its own page (ADR 0086)", async () => {
    const { api, asked } = backend({ ...master, "/v1/feed": { items: [] } })

    expect((await readPageStart("/", ON, api)).map(({ key }) => key)).toEqual(["session", "my-creator-profile"])
    expect(asked).toEqual(["/v1/me", "/v1/me/creator-profile"])
    expect((await readPageStart("/feed", ON, api)).map(({ key }) => key)).toContain("feed-all")
  })

  it("reads the conversation that a letter leads to, while the messages are on (ADR 0086)", async () => {
    const { api, asked } = backend({ ...buyer, [`/v1/conversations/${ID}`]: { id: ID } })

    for (const path of [`/messages/${ID}`, `/cabinet/messages/${ID}`]) expect(await readPageStart(path, ON, api)).toContainEqual({ key: `conversation-${ID}`, data: { id: ID } })
    asked.length = 0
    await readPageStart(`/messages/${ID}`, OFF, api)
    await readPageStart("/messages/all", ON, api)
    expect(asked.filter((path) => path.startsWith("/v1/conversations"))).toEqual([])
  })

  it("leaves out what has failed or was cut short, and keeps the rest", async () => {
    const { api } = backend({ ...master, "/v1/me/listings": new DOMException("too late", "TimeoutError"), "/v1/categories": { items: [] } })
    const keys = (await readPageStart("/cabinet/listings", OFF, api)).map(({ key }) => key)

    expect(keys).toContain("categories")
    expect(keys).not.toContain("my-listings")
  })
})
