import useSWR, { type Key, type SWRConfiguration } from "swr"
import { type Answer, unwrap } from "./answers"
import { api } from "./client"
import type { ApiError } from "./errors"
import type { Read } from "@/lib/reads"

// The helpers that do not need React live in `answers.ts` (Server Components import them from there); these names stay importable here.
export { type Answer, type Page, expectOk, unwrap } from "./answers"

/**
 * A read by SWR with a fetcher of your own: `key` says what is read (`null` reads nothing). SWR calls the first read of the browser
 * loading even when the page server has read it already (ADR 0067); here only a read with nothing to show yet is.
 */
export function useRead<T>(key: Key, fetcher: () => Promise<T>, config?: SWRConfiguration<T, ApiError>) {
  const read = useSWR<T, ApiError>(key, fetcher, config)
  // SWR draws a component again only for the parts of the answer that it has looked at, so they stay behind their getters.
  return {
    mutate: read.mutate,
    get data() {
      return read.data
    },
    get error() {
      return read.error
    },
    get isLoading() {
      return read.isLoading && read.data === undefined
    },
  }
}

/** One of the reads that the page server may have made already (`lib/reads.ts`); `null` reads nothing. */
export function useKnown<T>(what: Read<T> | null, config?: SWRConfiguration<T, ApiError>) {
  return useRead<T>(what?.key ?? null, () => unwrap(what!.load(api)), config)
}

/** A read by SWR: `load` is a call of the client (`() => api.GET("/v1/...")`), `key` says what is read (`null` reads nothing). */
export function useGet<T>(key: Key, load: () => Promise<Answer<T>>, config?: SWRConfiguration<T, ApiError>) {
  return useRead<T>(key, () => unwrap(load()), config)
}
