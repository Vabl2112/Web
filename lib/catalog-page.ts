import { notFound, permanentRedirect, redirect } from "next/navigation"
import { unwrap } from "@/lib/api/answers"
import { ApiError } from "@/lib/api/errors"
import { serverApi } from "@/lib/api/server"
import { type CatalogQuery, type Category, catalogHref, catalogPath, categoryOfPath, linkedCategory, parseCatalogQuery } from "@/lib/catalog"
import { type SearchParams, firstOf } from "@/lib/search-params"

/** The page of a section (`/listings`) and of its categories (`/listings/category/ceramics/tableware`) take the same props. */
export interface CatalogPageProps {
  params: Promise<{ category?: string | string[] }>
  searchParams: SearchParams
}

export interface CatalogAddress {
  query: CatalogQuery
  /** Where the list goes on, for the page behind «Показать ещё» opened as a link. */
  cursor?: string
  categories: Category[]
}

/** The address of a page as one text, so that its metadata and its body, which ask for the same thing, read it once (`cache`). */
export async function addressKey({ params, searchParams }: CatalogPageProps): Promise<string> {
  const [{ category }, search] = await Promise.all([params, searchParams])
  return JSON.stringify([[category ?? []].flat(), search])
}

/**
 * What the address of a page of [section] asks for. A category stands in the path by its slug (ADR 0051): a slug nobody has is a page that
 * does not exist, and an old link with the id of a category goes to its page for good, with the other filters.
 */
export async function readAddress(section: string, key: string): Promise<CatalogAddress> {
  const [slugs, params] = JSON.parse(key) as [string[], Awaited<SearchParams>]
  const { items: categories } = await unwrap(serverApi.GET("/v1/categories"))
  const path = slugs.length === 0 ? {} : categoryOfPath(categories, slugs)
  if (path === null) notFound()
  const query = parseCatalogQuery(params, path)
  const linked = { ...query, ...linkedCategory(categories, query) }
  if (catalogPath(section, linked) !== catalogPath(section, query)) permanentRedirect(catalogHref(section, linked))
  return { query, cursor: firstOf(params.cursor), categories }
}

/** A page of a list; a cursor that the API does not take (a broken or a very old link) leads to the start of the list. */
export async function pageFrom<T>(section: string, { query, cursor }: CatalogAddress, load: Promise<T>): Promise<T> {
  try {
    return await load
  } catch (error) {
    if (cursor !== undefined && error instanceof ApiError && error.status === 400) redirect(catalogHref(section, query))
    throw error
  }
}
