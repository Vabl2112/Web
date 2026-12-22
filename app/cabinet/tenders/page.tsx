import { TenderBoard } from "@/components/tenders/tender-board"
import { parseCatalogQuery } from "@/lib/catalog"
import { firstOf, type SearchParams } from "@/lib/search-params"
import { parseTenderListState } from "@/lib/tenders"

export default async function CabinetTendersPage({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams
  const { categoryId, cityId, cityName } = parseCatalogQuery(query)
  return <TenderBoard view={firstOf(query.view)} state={parseTenderListState(firstOf(query.state))} filter={{ categoryId, cityId, cityName }} />
}
