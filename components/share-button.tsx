"use client"

import { type ComponentProps, useEffect, useState } from "react"
import { Check, Share2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** How long «Ссылка скопирована» stands on the button. */
const TOLD_MS = 3000

type Outcome = "COPIED" | "REFUSED" | null

interface ShareButtonProps {
  /** The page to share, from the root of the site. */
  path: string
  /** What the system window of a phone calls the link. */
  title: string
  label: string
  /** Only the icon on a phone, where there is no room for the words; they stay for a reader of the screen. */
  iconOnPhone?: boolean
  className?: string
  variant?: ComponentProps<typeof Button>["variant"]
  size?: ComponentProps<typeof Button>["size"]
}

/** Whether the system window of sharing is the way here: it is made for a finger, a computer copies the link at once. */
const hasShareWindow = () => typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches

/**
 * «Поделиться» (ADR 0065): the system window on a phone, the link in the clipboard on a computer. When the browser gives neither, the
 * address is written out, so that it can be copied by hand.
 */
export function ShareButton({ path, title, label, iconOnPhone = false, className, variant = "outline", size }: ShareButtonProps) {
  const [outcome, setOutcome] = useState<Outcome>(null)

  useEffect(() => {
    if (outcome !== "COPIED") return
    const timer = window.setTimeout(() => setOutcome(null), TOLD_MS)
    return () => window.clearTimeout(timer)
  }, [outcome])

  const share = async () => {
    const url = new URL(path, window.location.origin).href
    if (hasShareWindow()) {
      try {
        await navigator.share({ title, url })
        return
      } catch (error) {
        // The person has closed the window: nothing to tell.
        if (error instanceof DOMException && error.name === "AbortError") return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setOutcome("COPIED")
    } catch {
      setOutcome("REFUSED")
    }
  }

  const copied = outcome === "COPIED"
  const Icon = copied ? Check : Share2
  return (
    <>
      <Button type="button" variant={variant} size={size} className={cn("gap-2", className)} onClick={() => void share()}>
        <Icon aria-hidden className="size-4" />
        <span className={iconOnPhone ? "max-sm:sr-only" : undefined}>{copied ? "Ссылка скопирована" : label}</span>
      </Button>
      <span role="status" className="sr-only">
        {copied ? "Ссылка скопирована" : ""}
      </span>
      {outcome === "REFUSED" ? (
        <span role="alert" className="w-full text-sm break-all">
          Браузер не дал скопировать ссылку. Вот она: {new URL(path, window.location.origin).href}
        </span>
      ) : null}
    </>
  )
}
