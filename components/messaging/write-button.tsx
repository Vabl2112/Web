"use client"

import { type ComponentProps, type ReactNode, useState } from "react"
import Link from "@/components/link"
import { usePathname, useSearchParams } from "next/navigation"
import { PartNotLoaded } from "@/components/bottom-notice"
import { useChat } from "@/components/messaging/chat-provider"
import { Button } from "@/components/ui/button"
import { reportWrite } from "@/components/views/view-tracker"
import { unwrap } from "@/lib/api/answers"
import { api, withReturnTo } from "@/lib/api/client"
import { useSession } from "@/lib/auth/session"
import { useFeatures, useRefreshFeatures } from "@/lib/features"
import { useLazyPart } from "@/lib/lazy-part"
import type { MessageContent } from "@/lib/messaging"
import { refreshInbox } from "@/lib/messaging-hooks"
import { cn } from "@/lib/utils"

const loadDialog = () => import("@/components/messaging/write-dialog").then((module) => module.WriteDialog)

/**
 * The query that brings a person back to the open form after the login (AC-18). A page may have many buttons, so its value names the one
 * that was pressed: the listing it asks about, or the creator.
 */
const WRITE_PARAM = "write"

interface WriteButtonProps {
  creatorId: string
  /** The listing the person is looking at: it goes with the first message as a card. */
  listing?: { id: string; title: string }
  /** The large button of a showcase header (capitals, wide), instead of the plain one. */
  prominent?: boolean
  /** A text the box starts with, for a message that is prepared (the summary of the calculator). */
  prefill?: string
  /** The words on the button; "Написать" by default. It may be markup, such as a shorter text for a narrow card on a phone. */
  label?: ReactNode
  /** An icon before the words (the card of a product has one, as in the prototype). */
  icon?: ReactNode
  /** More classes for the button, for the place it stands in (for example the full width of a card). */
  className?: string
  variant?: ComponentProps<typeof Button>["variant"]
}

const PROMINENT = "px-8 py-6 text-base font-semibold"

/**
 * "Написать" on a showcase or a listing. A guest is sent to the login page and comes back to this page with the form open; a signed-in
 * person writes in a dialog and the new conversation opens in the chat window. Nothing is shown while messaging is off (AC-45).
 */
export function WriteButton({ creatorId, listing, prominent = false, prefill, label = "Написать", icon, className, variant }: WriteButtonProps) {
  const { messaging } = useFeatures()
  const refreshFeatures = useRefreshFeatures()
  const { account, isLoading } = useSession()
  const chat = useChat()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const about = listing?.id ?? creatorId
  // The button of the calculator asks about the creator too, but what was counted is gone after the login: the plain form opens then.
  const wantsForm = searchParams.get(WRITE_PARAM) === about && prefill === undefined
  const [opened, setOpened] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const open = opened || (wantsForm && !dismissed)
  // A page may have a button on every card: the form comes with the first press of one.
  const { part: WriteDialog, failed } = useLazyPart(loadDialog, open && messaging && account !== null)

  if (!messaging) return null
  // Who is signed in is known in a moment: the button keeps its place, so the page does not jump when it appears.
  if (isLoading) {
    return (
      <Button type="button" disabled aria-hidden variant={variant} className={cn("invisible w-fit", prominent && PROMINENT, className)}>
        {icon}
        {label}
      </Button>
    )
  }

  // A press counts for the statistics of the master (ADR 0032), whether or not a message follows.
  const counted = () => (listing ? reportWrite("LISTING", listing.id) : reportWrite("CREATOR", creatorId))

  // The other filters of the page stay, so the person comes back to the same list.
  const query = new URLSearchParams(searchParams.toString())
  query.set(WRITE_PARAM, about)
  const back = `${pathname}?${query.toString()}`

  if (account === null) {
    return (
      <Button asChild variant={variant} className={cn("w-fit", prominent && PROMINENT, className)}>
        <Link href={withReturnTo("/login", back)} onClick={counted}>
          {icon}
          {label}
        </Link>
      </Button>
    )
  }

  const close = () => {
    setOpened(false)
    setDismissed(true)
  }

  const send = async (content: MessageContent) => {
    const begun = await api.POST("/v1/conversations", { body: { creatorId, ...(listing ? { listingId: listing.id } : {}), ...content } })
    // An administrator may have switched the messages off meanwhile, which is the same answer: the button goes then, with its window.
    if (begun.response.status === 404) await refreshFeatures()
    const conversation = await unwrap(Promise.resolve(begun))
    await refreshInbox()
    close()
    chat.open(conversation.id)
  }

  return (
    <>
      <Button variant={variant} className={cn("w-fit", prominent && PROMINENT, className)} onClick={() => { counted(); setOpened(true) }}>
        {icon}
        {label}
      </Button>
      {WriteDialog ? (
        <WriteDialog
          open={open}
          onOpenChange={(next) => (next ? setOpened(true) : close())}
          creatorId={creatorId}
          about={listing?.title}
          prefill={prefill}
          emailVerified={account.emailVerified}
          returnTo={back}
          onSend={send}
        />
      ) : null}
      {failed && open ? <PartNotLoaded what="Форма сообщения не открылась." reopen={prefill === undefined ? back : undefined} /> : null}
    </>
  )
}
