import { OrderBoard } from "@/components/orders/order-board"
import { parseOrderListState } from "@/lib/orders"
import { firstOf, type SearchParams } from "@/lib/search-params"

export default async function CabinetOrdersPage({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams
  const role = firstOf(query.role)
  const state = parseOrderListState(firstOf(query.state))
  return <OrderBoard key={`${role ?? ""}-${state}`} role={role} state={state} />
}
