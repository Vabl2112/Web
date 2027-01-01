"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { FeedScreen } from "@/components/feed/feed"
import { Skeleton } from "@/components/ui/skeleton"
import { useKnown } from "@/lib/api/hooks"
import { hasShownPerson, useSession } from "@/lib/auth/session"
import { MY_PROFILE } from "@/lib/reads"

/** Where the front page sends a master: the showcase as the public sees it, or the cabinet while the public cannot see it yet. */
export function masterHomeOf(profile: { id: string; status: string; suspensionReasons: unknown[] }): string {
  return profile.status === "PUBLISHED" && profile.suspensionReasons.length === 0 ? `/creators/${profile.id}` : "/cabinet"
}

function Waiting() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <Skeleton className="size-12 rounded-full" />
      <span className="sr-only">Загрузка…</span>
    </div>
  )
}

/**
 * The front page of a person who has signed in, as in the first web: a master goes to his or her own page, everybody else gets the feed
 * (ADR 0025). The server sends no cookie of the user to the API, so the role is known only here, from the session of the browser.
 */
export function SignedInHome() {
  const router = useRouter()
  const { isLoading, isCreator, hasEnded } = useSession()
  // The mark of a session that is over (the password was changed elsewhere, the account is suspended): the answer has taken the mark away,
  // so the page drawn again is the one of a guest. A feed that was already open stays and asks to sign in (ADR 0083).
  const [cameTooLate] = useState(() => !hasShownPerson())
  const over = hasEnded && cameTooLate && !hasShownPerson()
  const { data: profile, error } = useKnown(isCreator ? MY_PROFILE : null, {
    shouldRetryOnError: false,
    revalidateOnFocus: false,
  })
  const target = profile ? masterHomeOf(profile) : isCreator && error ? "/cabinet" : null

  useEffect(() => {
    if (target) router.replace(target)
  }, [router, target])

  useEffect(() => {
    if (over) router.refresh()
  }, [router, over])

  if (isLoading || isCreator || over) return <Waiting />
  return <FeedScreen />
}
