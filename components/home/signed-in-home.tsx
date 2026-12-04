"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { FeedScreen } from "@/components/feed/feed"
import { Skeleton } from "@/components/ui/skeleton"
import { api } from "@/lib/api/client"
import { useGet } from "@/lib/api/hooks"
import { useSession } from "@/lib/auth/session"
import { PROFILE_KEY } from "@/lib/cabinet-hooks"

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
  const { isLoading, isCreator } = useSession()
  const { data: profile, error } = useGet(isCreator ? PROFILE_KEY : null, () => api.GET("/v1/me/creator-profile"), {
    shouldRetryOnError: false,
    revalidateOnFocus: false,
  })
  const target = profile ? masterHomeOf(profile) : isCreator && error ? "/cabinet" : null

  useEffect(() => {
    if (target) router.replace(target)
  }, [router, target])

  if (isLoading || isCreator) return <Waiting />
  return <FeedScreen />
}
