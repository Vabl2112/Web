import type { Answer } from "@/lib/api/answers"
import type { ApiClient } from "@/lib/api/client"
import { canSubmit } from "@/lib/cabinet"
import { parseCatalogQuery } from "@/lib/catalog"
import type { Features } from "@/lib/features"
import { parseOrderListState, parseOrderRole } from "@/lib/orders"
import * as reads from "@/lib/reads"
import { DEFAULT_WEEKS, SUMMARY_WEEKS } from "@/lib/statistics"
import { parseTenderListState, parseTenderView } from "@/lib/tenders"

/** An answer that the page server has read for the person, under the key by which the hooks of the browser look for it. */
export interface KnownRead {
  key: reads.Read<unknown>["key"]
  data: unknown
  /** The first page of a list that is read page after page. */
  list?: true
}

/** The page of one order, one request or one conversation; anything else in its place is no id and is not asked about. */
const ONE = /^(?:\/cabinet)?\/(orders|tenders|messages)\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i

/**
 * What the page of a signed-in person at [address] shows, read before it is drawn (ADR 0067, 0086): who the person is, the counters of the
 * header and the menu, and the content of the page; the feed is mixed for [city], the one the person chose last, when the address names
 * none. A read that fails, or that has not answered when the time of [api] is up, is left out, and the browser asks for it as before; so is
 * everything when nobody is signed in.
 */
export async function readPageStart(address: string, features: Features, api: ApiClient, city?: string): Promise<KnownRead[]> {
  const known: KnownRead[] = []
  const answerOf = async <T>(call: () => Promise<Answer<T>>): Promise<T | undefined> => {
    try {
      const { data, response } = await call()
      return response.ok ? data : undefined
    } catch {
      return undefined
    }
  }
  const read = async <T>(what: reads.Read<T>): Promise<T | undefined> => {
    const data = await answerOf(() => what.load(api))
    if (data !== undefined) known.push({ key: what.key, data })
    return data
  }
  const readList = async <T>(what: reads.ListRead<T>) => {
    const data = await answerOf(() => what.load(api))
    if (data !== undefined) known.push({ key: reads.pageKeyOf(what), data, list: true })
  }

  const account = await read(reads.SESSION)
  if (account === undefined) return []
  const isCreator = account.roles.includes("CREATOR")
  const showcase = isCreator ? read(reads.MY_PROFILE) : Promise.resolve(undefined)
  const { pathname, searchParams } = new URL(address, "http://this-site.invalid")
  // The front page only sends a master on to the own showcase (`HomePage`): there is nothing else to read.
  if (pathname === "/" && isCreator) {
    await showcase
    return known
  }

  const readPage = async () => {
    const [, kind, id] = ONE.exec(pathname) ?? []
    if (kind === "orders" && features.orders) return read(reads.orderOf(id!))
    if (kind === "tenders" && features.tenders) {
      const [tender] = await Promise.all([read(reads.tenderOf(id!)), isCreator ? undefined : readList(reads.bidListOf(id!))])
      return isCreator && tender?.mine ? readList(reads.bidListOf(id!)) : undefined
    }
    if (kind === "messages" && features.messaging) return read(reads.conversationOf(id!))
    switch (pathname) {
      case "/":
      case "/feed":
        return read(reads.feedOf(searchParams.get("cityId") ?? city))
      case "/messages":
      case "/cabinet/messages":
        return features.messaging ? read(reads.CONVERSATIONS) : undefined
      case "/cabinet": {
        const profile = await showcase
        if (!profile) return
        if (profile.status === "PUBLISHED") return read(reads.myStatistics(SUMMARY_WEEKS))
        if (!canSubmit(profile.status)) return
        return Promise.all([read(reads.MY_CHECKLIST), read(reads.MY_PORTFOLIO), read(reads.MY_LISTINGS)])
      }
      case "/cabinet/orders": {
        if (!features.orders) return
        const role = isCreator ? parseOrderRole(searchParams.get("role") ?? undefined, true) : "BUYER"
        return readList(reads.orderListOf(role, parseOrderListState(searchParams.get("state") ?? undefined)))
      }
      case "/cabinet/tenders": {
        if (!features.tenders) return
        const view = parseTenderView(searchParams.get("view") ?? undefined, isCreator)
        const { category, cityId } = parseCatalogQuery(Object.fromEntries(searchParams))
        const list = readList(reads.tenderListOf(view, parseTenderListState(searchParams.get("state") ?? undefined), category?.id, cityId))
        return Promise.all([list, view === "BOARD" ? read(reads.CATEGORIES) : undefined])
      }
      case "/cabinet/tenders/new":
      case "/cabinet/profile":
        return read(reads.CATEGORIES)
      case "/cabinet/subscriptions":
        return read(reads.MY_SUBSCRIPTIONS)
      case "/cabinet/account":
        return features.messaging ? read(reads.MY_NOTIFICATIONS) : undefined
    }
    // The other pages belong to a master.
    if (!isCreator) return
    switch (pathname) {
      case "/cabinet/listings":
        return Promise.all([read(reads.MY_LISTINGS), read(reads.CATEGORIES)])
      case "/cabinet/portfolio":
        return Promise.all([read(reads.MY_PORTFOLIO), read(reads.CATEGORIES)])
      case "/cabinet/posts":
        return Promise.all([read(reads.MY_POSTS), read(reads.MY_LISTINGS)])
      case "/cabinet/calculator":
        return Promise.all([read(reads.MY_CALCULATOR), read(reads.CATEGORIES)])
      case "/cabinet/statistics":
        return read(reads.myStatistics(DEFAULT_WEEKS))
    }
  }

  await Promise.all([
    showcase,
    features.messaging ? read(reads.INBOX) : undefined,
    features.orders ? read(reads.ORDER_COUNTERS) : undefined,
    features.tenders ? read(reads.TENDER_COUNTERS) : undefined,
    readPage(),
  ])
  return known
}
