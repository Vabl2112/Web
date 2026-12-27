"use client"

import { useEffect } from "react"
import { mutate } from "swr"
import { forgetEverything, hasShownPerson, isAnotherPerson, useSession } from "@/lib/auth/session"
import { onSessionNews } from "@/lib/auth/tabs"
import { forgetDrafts } from "@/lib/drafts"
import { SESSION } from "@/lib/reads"

/**
 * The tabs of a browser share one session. When somebody signs out in one of them, or another person signs in, a tab with the pages of the
 * last person loads anew: what is typed there would be saved into the account of the next one, and what is shown is not theirs to see.
 */
export function AccountWatch() {
  const { account } = useSession()
  const id = account?.id

  useEffect(() => {
    if (id && isAnotherPerson(id)) void startAnew()
  }, [id])

  useEffect(
    () =>
      onSessionNews((news) => {
        if (news === "signed-out" && hasShownPerson()) void startAnew()
        else void mutate(SESSION.key)
      }),
    [],
  )
  return null
}

/** First the pages lose what they show, then they load: a page that asks before it is left could otherwise stay as it was. */
async function startAnew() {
  forgetDrafts()
  await forgetEverything()
  window.location.reload()
}
