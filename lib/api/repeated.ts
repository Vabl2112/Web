import type { SWRConfiguration } from "swr"
import { mayPass } from "@/lib/api/errors"
import { INBOX_INTERVAL_MS } from "@/lib/messaging"

/**
 * A read that an open page repeats every half minute while the tab is in sight (AC-23). After a round that has failed SWR makes no other until
 * the person leaves the tab and comes back, so one deploy or a moment without a network would silence the bell of a tab that stays in sight for
 * good (ADR 0087): a failed round is followed by the next one like any other.
 */
export const REPEATED = {
  revalidateOnFocus: true,
  refreshWhenHidden: false,
  refreshInterval: INBOX_INTERVAL_MS,
  shouldRetryOnError: mayPass,
  onErrorRetry: (_error, _key, _config, readAgain, how) => {
    setTimeout(() => {
      // A tab out of sight asks for nothing; its return is a round of its own.
      if (document.visibilityState === "visible") void readAgain(how)
    }, INBOX_INTERVAL_MS)
  },
} as const satisfies SWRConfiguration
