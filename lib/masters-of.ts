import { serverApi } from "@/lib/api/server"
import type { CategoryKey } from "@/lib/catalog"

/**
 * Whether nobody works in the category yet: then its empty page does not promise that masters will answer a request (ADR 0061). When the
 * API does not answer, somebody might.
 */
export async function nobodyWorksIn(category: CategoryKey | undefined): Promise<boolean> {
  if (category === undefined) return false
  const { data } = await serverApi.GET("/v1/creators", { params: { query: { categoryId: category.id, limit: 1 } } })
  return data?.items.length === 0
}
