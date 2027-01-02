import { cache } from "react"
import { cookies, headers } from "next/headers"
import { SESSION_COOKIE, apiOfPerson, serverApi } from "@/lib/api/server"
import { CITY_COOKIE, parseCity } from "@/lib/city-memory"
import { type KnownRead, readPageStart } from "@/lib/page-start"
import type { Read } from "@/lib/reads"
import { PERSONAL_HEADER, SESSION_MARKER_COOKIE } from "@/proxy"

/**
 * How long a page of a person waits for the backend in all: one that is slower than this is asked by the browser, and the page shows its
 * frame meanwhile.
 */
const PERSONAL_LIMIT_MS = 800

/** The same for the features on every other page: the terms and the login page need nothing else, so they come while the backend is silent. */
const FRAME_LIMIT_MS = 1_500

/**
 * What the server knows before the browser asks: the features of the backend, that nobody is signed in when the browser has no marker of a
 * session, the city the person chose last, and the data of a page of a signed-in person (ADR 0067, 0086). With them the first HTML already
 * has the buttons and the content of the page. A failure only leaves the browser to ask itself. The layout and the page share one reading.
 */
export const readStart = cache(async () => {
  const [jar, head] = await Promise.all([cookies(), headers()])
  const page = head.get(PERSONAL_HEADER)
  const city = jar.get(CITY_COOKIE)?.value ?? null
  const limit = AbortSignal.timeout(page ? PERSONAL_LIMIT_MS : FRAME_LIMIT_MS)
  const answer = await serverApi.GET("/v1/meta/client-versions", { signal: limit }).catch(() => undefined)
  const api = page ? apiOfPerson(jar.get(SESSION_COOKIE)?.value, limit) : null
  return {
    versions: answer?.data,
    guest: !jar.get(SESSION_MARKER_COOKIE)?.value,
    city,
    personal: page && api && answer?.data ? await readPageStart(page, answer.data.features, api, parseCity(city)?.id) : [],
  }
})

/** The answer to [what] among what was read, if it is there. */
export const readOf = <T>(personal: readonly KnownRead[], what: Read<T>) => personal.find(({ key }) => key === what.key)?.data as T | undefined
