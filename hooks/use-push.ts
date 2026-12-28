"use client"

import { useEffect, useState } from "react"
import { useRead } from "@/lib/api/hooks"
import { errorTextOf } from "@/lib/api/errors"
import { useSession } from "@/lib/auth/session"
import { useFeatures } from "@/lib/features"
import { type Device, type DeviceState, closeNotices, closeOffer, readDevice, turnOff, turnOn } from "@/lib/push"

const NO_SERVICE = "Браузер не смог подключиться к своей службе уведомлений. Попробуйте позже или в другом браузере. Письма приходят как раньше."

/** The key under which the state of this browser is kept; it belongs to the person, so a logout forgets it. */
export const deviceKeyOf = (person: string) => ["push-device", person]

/** The notifications of this browser for the person who is signed in: how they stand, and the switch. Nothing while the feature is off. */
export function usePush() {
  const { push } = useFeatures()
  const { account } = useSession()
  const person = push && account ? account.id : null
  const { data: device, mutate } = useRead<Device>(person && deviceKeyOf(person), () => readDevice(person!), {
    shouldRetryOnError: false,
    revalidateOnFocus: true,
  })
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const change = async (to: () => Promise<DeviceState>) => {
    setBusy(true)
    setFailure(null)
    try {
      const state = await to()
      await mutate((before) => ({ mayOffer: before?.mayOffer ?? false, state }), { revalidate: false })
      return state
    } catch (problem) {
      // What the browser itself refuses is a DOMException; the rest are the usual failures of the API.
      setFailure(problem instanceof DOMException ? NO_SERVICE : errorTextOf(problem))
      return null
    } finally {
      setBusy(false)
    }
  }

  return {
    device,
    busy,
    failure,
    turnOn: () => change(() => turnOn(person!)),
    turnOff: () => change(turnOff),
    closeOffer: () => {
      closeOffer()
      void mutate((before) => before && { ...before, mayOffer: false }, { revalidate: false })
    },
  }
}

/** Takes the notices about [tag] from the device while the page of that thing is on the screen; `null` takes nothing. */
export function useSeenNotices(tag: string | null) {
  useEffect(() => {
    if (tag === null) return
    const seen = () => {
      if (document.visibilityState === "visible") void closeNotices(tag).catch(() => undefined)
    }
    seen()
    document.addEventListener("visibilitychange", seen)
    return () => document.removeEventListener("visibilitychange", seen)
  }, [tag])
}
