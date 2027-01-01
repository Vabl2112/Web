import { serverApi } from "@/lib/api/server"
import type { CategoryKey } from "@/lib/catalog"

/**
 * Whether nobody works in the category yet, or on the site at all when no category is asked for (ADR 0083): then the empty page does not
 * promise that masters will answer a request (ADR 0061). When the API does not answer, somebody might.
 */
export async function nobodyWorksIn(category: CategoryKey | undefined): Promise<boolean> {
  const { data } = await serverApi.GET("/v1/creators", { params: { query: { categoryId: category?.id, limit: 1 } } })
  return data?.items.length === 0
}

/** The way for a master from a page where nobody works yet. */
export const firstMasterWay = (category: CategoryKey | undefined) => ({
  href: "/cabinet",
  label: category ? "Стать здесь первым мастером" : "Стать первым мастером",
})
