"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { FeedScreen } from "@/components/feed/feed"
import { Skeleton } from "@/components/ui/skeleton"
import { useKnown } from "@/lib/api/hooks"
import { hasShownPerson, useSession } from "@/lib/auth/session"
import { masterHomeOf } from "@/lib/cabinet"
import { MY_PROFILE } from "@/lib/reads"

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
 * (ADR 0025). Opened by its address, the page comes with the feed in it, and a master is sent on before it is drawn (`HomePage`); after a
 * move between pages, or when the server had no answer in time, the browser finds the role itself.
 */
export function SignedInHome() {
  const router = useRouter()
  const { isLoading, isCreator, hasEnded, hasFailed } = useSession()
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

  // When the site does not say who is here, the feed says what has happened; a master is sent on once the site answers (ADR 0089).
  if ((isLoading && !hasFailed) || isCreator || over) return <Waiting />
  return <FeedScreen />
}
