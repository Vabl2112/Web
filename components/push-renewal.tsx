"use client"

import { useEffect } from "react"
import { mutate } from "swr"
import { deviceKeyOf } from "@/hooks/use-push"
import { useSession } from "@/lib/auth/session"
import { useFeatures } from "@/lib/features"
import { forgetRenewal, renew } from "@/lib/push"

/** Who has switched the notifications on in this browser gets them again after a new login, without a question (ADR 0070 of egg-backend). */
export function PushRenewal() {
  const { push } = useFeatures()
  const { account } = useSession()
  const person = account === null ? null : account?.id

  useEffect(() => {
    if (person === null) forgetRenewal()
    else if (push && person) void renew(person).then((renewed) => renewed && mutate(deviceKeyOf(person)))
  }, [push, person])
  return null
}
