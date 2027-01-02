import type { Answer, Page } from "@/lib/api/answers"
import type { ApiClient } from "@/lib/api/client"
import { FEED_PAGE_SIZE, feedKey } from "@/lib/feed"
import { ORDER_PAGE, type Order, type OrderListState, type OrderRole } from "@/lib/orders"
import { type Bid, TENDER_PAGE, type Tender, type TenderListState, type TenderView } from "@/lib/tenders"

// The reads of a signed-in person that the page server may make before the browser does (ADR 0067). Each is told once, its key together
// with its call, so that what the server has read is always found by the hook that needs it. Nothing here needs React.

export interface Read<T> {
  /** The key the answer is kept under. */
  key: string | readonly [string, ...string[]]
  load(api: ApiClient): Promise<Answer<T>>
}

/** A list that is read page after page by the cursor. */
export interface ListRead<T> {
  /** Tells one list from another. */
  name: readonly [string, ...string[]]
  load(api: ApiClient, cursor?: string): Promise<Answer<Page<T>>>
}

/** The key of one page of a list; the first page has no cursor. */
export const pageKeyOf = (list: Pick<ListRead<unknown>, "name">, cursor = ""): readonly [string, ...string[]] => [...list.name, cursor]

const read = <T>(key: Read<T>["key"], load: Read<T>["load"]): Read<T> => ({ key, load })

export const SESSION = read("session", (api) => api.GET("/v1/me"))
export const INBOX = read("inbox-summary", (api) => api.GET("/v1/me/inbox/summary"))
export const ORDER_COUNTERS = read("order-counters", (api) => api.GET("/v1/orders/counters"))
export const TENDER_COUNTERS = read("tender-counters", (api) => api.GET("/v1/tenders/counters"))
export const CATEGORIES = read("categories", (api) => api.GET("/v1/categories"))

// Every read of the cabinet has a key that starts with `my-`, so one call can refresh them all after a change.
const MY_PAGE = 60

export const MY_PROFILE = read("my-creator-profile", (api) => api.GET("/v1/me/creator-profile"))
export const MY_CHECKLIST = read("my-checklist", (api) => api.GET("/v1/me/creator-profile/publication-checklist"))
/** The first page of the listings of the creator; one page is up to 60, far more than a showcase has in the first versions. */
export const MY_LISTINGS = read("my-listings", (api) => api.GET("/v1/me/listings", { params: { query: { limit: MY_PAGE } } }))
export const MY_PORTFOLIO = read("my-portfolio", (api) => api.GET("/v1/me/portfolio-items"))
/** The newest posts of the showcase in any review state (ADR 0025); at ten posts a day one page of 60 covers the recent ones. */
export const MY_POSTS = read("my-posts", (api) => api.GET("/v1/me/posts", { params: { query: { limit: MY_PAGE } } }))
export const MY_CALCULATOR = read("my-calculator", (api) => api.GET("/v1/me/calculator"))
export const MY_NOTIFICATIONS = read("my-notification-settings", (api) => api.GET("/v1/me/notification-settings"))
export const MY_SUBSCRIPTIONS = read("my-subscriptions", (api) => api.GET("/v1/me/subscriptions"))
export const myStatistics = (weeks: number) => read(`my-statistics-${weeks}`, (api) => api.GET("/v1/me/statistics", { params: { query: { weeks } } }))

export const ORDERS = "orders"
export const orderOf = (id: string) => read([ORDERS, "one", id], (api) => api.GET("/v1/orders/{id}", { params: { path: { id } } }))

export const orderListOf = (role: OrderRole, state: OrderListState): ListRead<Order> => ({
  name: [ORDERS, "list", role, state],
  load: (api, cursor) => api.GET("/v1/orders", { params: { query: { role, state, limit: ORDER_PAGE, cursor } } }),
})

/** The first page of the feed (ADR 0025), mixed for a city. */
export const feedOf = (cityId: string | undefined) =>
  read(feedKey(cityId), (api) => api.GET("/v1/feed", { params: { query: { cityId, limit: FEED_PAGE_SIZE } } }))

const CONVERSATIONS_PAGE = 60

/** The conversations of a person, both as a buyer and as a creator; the lists filter them by `myRole`. */
export const CONVERSATIONS = read("conversations", (api) => api.GET("/v1/conversations", { params: { query: { limit: CONVERSATIONS_PAGE } } }))
export const conversationOf = (id: string) => read(`conversation-${id}`, (api) => api.GET("/v1/conversations/{id}", { params: { path: { id } } }))

export const TENDERS = "tenders"
export const tenderOf = (id: string) => read([TENDERS, "one", id], (api) => api.GET("/v1/tenders/{id}", { params: { path: { id } } }))

/** The requests of one tab of the board: the open ones by the filters, the answered ones, or the person's own. */
export function tenderListOf(view: TenderView, state: TenderListState, categoryId?: string, cityId?: string): ListRead<Tender> {
  const name = view === "BOARD" ? [view, categoryId ?? "", cityId ?? ""] : view === "MINE" ? [view, state] : [view]
  return {
    name: [TENDERS, "list", ...name],
    load: (api, cursor) => {
      const page = { limit: TENDER_PAGE, cursor }
      if (view === "BOARD") return api.GET("/v1/tenders", { params: { query: { categoryId, cityId, ...page } } })
      if (view === "ANSWERED") return api.GET("/v1/tenders/answered", { params: { query: page } })
      return api.GET("/v1/tenders/mine", { params: { query: { state, ...page } } })
    },
  }
}

/** The answers to a request of the person, the newest first. */
export const bidListOf = (id: string): ListRead<Bid> => ({
  name: [TENDERS, "list", "BIDS", id],
  load: (api, cursor) => api.GET("/v1/tenders/{id}/bids", { params: { path: { id }, query: { limit: TENDER_PAGE, cursor } } }),
})
