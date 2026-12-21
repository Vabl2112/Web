"use client"

import { useRouter } from "next/navigation"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { type CatalogOrder, type CatalogQuery, type CatalogSort, catalogHref, creatorOrderOf, listingOrderOf } from "@/lib/catalog"

interface Order<Value extends CatalogOrder = CatalogSort> {
  value: Value
  label: string
}

/** The best matches of the search first (ADR 0039): only offered, and the default, while there is a search. */
const RELEVANCE: Order<"RELEVANCE"> = { value: "RELEVANCE", label: "По совпадению" }

/** The orders of services and goods, as the select of the first web had them (ADR 0022). */
const LISTING_ORDERS: Order[] = [
  { value: "NEWEST", label: "Сначала новые" },
  { value: "PRICE_ASC", label: "Сначала дешевле" },
  { value: "PRICE_DESC", label: "Сначала дороже" },
  { value: "RATING", label: "По рейтингу мастера" },
]

/** The orders of masters, like the select of the first prototype: the newest first or the best rated (AC-49). */
const CREATOR_ORDERS: Order[] = [
  { value: "NEWEST", label: "Сначала новые" },
  { value: "RATING", label: "По рейтингу" },
]

/**
 * The order of the address for the one chosen: the default of the list (the best matches while searching, the newest first otherwise) is
 * no order in the address, so the same list has one address.
 */
function sortFor(query: CatalogQuery, orders: Order[], value: string): CatalogSort | undefined {
  if (value === "NEWEST" && !query.q) return undefined
  return orders.find((order) => order.value === value)?.value
}

interface OrderSelectProps {
  basePath: string
  query: CatalogQuery
  value: CatalogOrder
  orders: Order[]
  label: string
  className: string
}

/** A select of orders; a new order starts the list from its first page, the filters and the search stay. */
function OrderSelect({ basePath, query, value, orders, label, className }: OrderSelectProps) {
  const router = useRouter()
  const shown: Order<CatalogOrder>[] = query.q ? [RELEVANCE, ...orders] : orders
  return (
    <Select value={value} onValueChange={(chosen) => router.push(catalogHref(basePath, { ...query, sort: sortFor(query, orders, chosen) }))}>
      <SelectTrigger className={className} aria-label={label}>
        <SelectValue placeholder="Сортировка" />
      </SelectTrigger>
      <SelectContent>
        {shown.map((order) => (
          <SelectItem key={order.value} value={order.value}>
            {order.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** The order of services and goods. */
export function ListingSortSelect({ query, className }: { query: CatalogQuery; className?: string }) {
  return <OrderSelect basePath="/listings" query={query} value={listingOrderOf(query)} orders={LISTING_ORDERS} label="Порядок" className={className ?? "w-48"} />
}

/** The order of the list of masters. */
export function SortSelect({ basePath, query, className }: { basePath: string; query: CatalogQuery; className?: string }) {
  return <OrderSelect basePath={basePath} query={query} value={creatorOrderOf(query)} orders={CREATOR_ORDERS} label="Порядок мастеров" className={className ?? "w-40"} />
}
