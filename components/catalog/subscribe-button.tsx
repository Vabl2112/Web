"use client"

import { useState } from "react"
import Link from "@/components/link"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { expectOk, unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
import { useGet } from "@/lib/api/hooks"
import { useSession } from "@/lib/auth/session"
import { PROFILE_KEY } from "@/lib/cabinet-hooks"
import { FEED_KEY_PREFIX } from "@/lib/feed"
import { forgetGrownLists } from "@/lib/grown-lists"
import { subscribersText } from "@/lib/posts"
import { cn } from "@/lib/utils"

const QUIET = { shouldRetryOnError: false, revalidateOnFocus: false } as const

export const subscriptionKey = (creatorId: string) => `subscription-${creatorId}`

interface SubscribeButtonProps {
  creatorId: string
  /** The number of the page as the server read it, shown until the person's own state is read. */
  initialCount: number
  /** Without the number of subscribers next to the button (the card of the feed). */
  compact?: boolean
  /**
   * Whether the person follows the showcase, when the page already knows it: the feed offers only showcases one does not follow,
   * so it does not ask the API about each of them.
   */
  initialSubscribed?: boolean
}

/**
 * "Подписаться" on a showcase (ADR 0025). A guest goes to the login page and comes back here; a signed-in person follows or leaves
 * the showcase at once. On one's own showcase only the number is shown. When the state cannot be read, the button still works:
 * following is the same request whether one follows already or not. No subscribers is no number: «0 подписчиков» tells a buyer
 * nothing good about a new showcase (ADR 0038).
 */
export function SubscribeButton({ creatorId, initialCount, compact = false, initialSubscribed }: SubscribeButtonProps) {
  const { account, isLoading, isCreator } = useSession()
  const pathname = usePathname()
  const own = useGet(isCreator ? PROFILE_KEY : null, () => api.GET("/v1/me/creator-profile"), QUIET).data?.id === creatorId
  const known = initialSubscribed === undefined ? undefined : { subscribed: initialSubscribed, subscribersCount: initialCount }
  const state = useGet(
    account && !own ? subscriptionKey(creatorId) : null,
    () => api.GET("/v1/creators/{id}/subscription", { params: { path: { id: creatorId } } }),
    { ...QUIET, fallbackData: known, revalidateOnMount: known === undefined },
  )
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const count = state.data?.subscribersCount ?? initialCount
  const subscribed = state.data?.subscribed ?? false

  const toggle = async () => {
    setBusy(true)
    setFailure(null)
    try {
      const path = { params: { path: { id: creatorId } } }
      // The feed is another one now: it is read anew even on the way back to it.
      forgetGrownLists(FEED_KEY_PREFIX)
      if (subscribed) {
        await expectOk(api.DELETE("/v1/creators/{id}/subscription", path))
        await state.mutate({ subscribed: false, subscribersCount: Math.max(0, count - 1) }, { revalidate: true })
      } else {
        await state.mutate(await unwrap(api.PUT("/v1/creators/{id}/subscription", path)), { revalidate: false })
      }
    } catch (error) {
      setFailure(errorTextOf(error))
    }
    setBusy(false)
  }

  const counted = !compact && count > 0
  // On a phone the number is in the button, so that the buttons of a showcase stay in one row; without a button it stands by itself.
  const number = counted ? <span className={cn("text-sm text-muted-foreground", !own && "max-sm:hidden")}>{subscribersText(count)}</span> : null
  const inButton = counted ? <span className="opacity-70 sm:hidden">· {count}</span> : null
  const size = compact ? "" : "max-sm:h-11 max-sm:gap-1 max-sm:px-3"
  let button = null
  if (isLoading) {
    // The same place while the browser asks who is signed in, so the page does not jump.
    button = (
      <Button type="button" disabled aria-hidden size={compact ? "sm" : "default"} variant="secondary" className={cn("invisible", size)}>
        Подписаться
      </Button>
    )
  } else if (!own) {
    button =
      account === null ? (
        <Button asChild size={compact ? "sm" : "default"} variant="secondary" className={size}>
          <Link href={`/login?returnTo=${encodeURIComponent(pathname)}`}>Подписаться {inButton}</Link>
        </Button>
      ) : (
        <Button
          type="button"
          size={compact ? "sm" : "default"}
          variant={subscribed ? "outline" : "secondary"}
          className={size}
          disabled={busy || (state.data === undefined && state.error === undefined)}
          aria-pressed={subscribed}
          onClick={() => void toggle()}
        >
          {subscribed ? "Вы подписаны" : "Подписаться"} {inButton}
        </Button>
      )
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      {button}
      {number}
      {failure || state.error ? (
        <span role="alert" className="text-sm text-destructive">
          {failure ?? errorTextOf(state.error)}
        </span>
      ) : null}
    </div>
  )
}
