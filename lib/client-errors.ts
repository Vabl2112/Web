import type { components } from "@/lib/api/schema"

export type ClientErrorInput = components["schemas"]["ClientErrorInput"]
export type ClientErrorKind = components["schemas"]["ClientErrorKind"]

/** The limits of the contract. */
const MESSAGE_LENGTH = 500
const STACK_LENGTH = 4000
const PAGE_LENGTH = 500
/** One page tells of so many different errors: the first ones say what is wrong. */
const PER_PAGE = 3

const ADDRESS = "/v1/meta/client-errors"
const version = process.env.NEXT_PUBLIC_EGG_WEB_VERSION ?? "0"

/** The report about [error] on the page at [page]; what a person has in the address after the path stays out of it. */
export function clientErrorOf(kind: ClientErrorKind, error: unknown, page: string): ClientErrorInput {
  const known = error instanceof Error ? error : undefined
  const digest = (error as { digest?: unknown } | null | undefined)?.digest
  return {
    kind,
    message: (known ? `${known.name}: ${known.message}` : String(error)).slice(0, MESSAGE_LENGTH) || "(empty)",
    page: page.split(/[?#]/, 1)[0].slice(0, PAGE_LENGTH),
    ...(known?.stack ? { stack: known.stack.slice(0, STACK_LENGTH) } : {}),
    ...(typeof digest === "string" ? { digest: digest.slice(0, 100) } : {}),
  }
}

/** Whether our own scripts have thrown it: extensions of the browser and scripts of others fail on our pages too, and we cannot mend them. */
export function isOurs(error: unknown, origin: string): boolean {
  return error instanceof Error && (error.stack ?? "").includes(`${origin}/_next/`)
}

/** Sends a report; that it did not arrive changes nothing for anybody. */
export async function sendClientError(input: ClientErrorInput, base: string): Promise<void> {
  // Not the client of the API: this must work when anything else of the page does not, and an answer must never move the person anywhere.
  await fetch(`${base}${ADDRESS}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-EGG-Client": `web/${version}` },
    body: JSON.stringify(input),
    keepalive: true,
    credentials: "omit",
    signal: AbortSignal.timeout(5000),
  }).catch(() => undefined)
}

const told = new Set<string>()

/** Tells the team about an error on this page (ADR 0055), each once and at most [PER_PAGE] until the page is loaded again. */
export function reportFromBrowser(kind: ClientErrorKind, error: unknown) {
  if (process.env.NODE_ENV !== "production") return
  const input = clientErrorOf(kind, error, window.location.pathname)
  if (told.size >= PER_PAGE || told.has(input.message)) return
  told.add(input.message)
  void sendClientError(input, "/api")
}
