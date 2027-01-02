"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useChat } from "@/components/messaging/chat-provider"
// The window opens with the page here, so its code comes with the page, not after it (ADR 0086).
import "@/components/messaging/chat-window"
import { useSession } from "@/lib/auth/session"

interface OpenChatProps {
  /** The conversation to open; without it the list of conversations. */
  conversationId?: string
  /** The page to show under the window (the address of a link from an e-mail is not a page any more). */
  then: string
  /** The page under the window for a person without a showcase, when it is another one: the cabinet of a buyer starts at "Подписки". */
  thenForBuyer?: string
}

/** The old addresses of the conversations (`/messages/...`, `/cabinet/messages/...`) stay as links: they open the chat window over `then`. */
export function OpenChat({ conversationId, then, thenForBuyer }: OpenChatProps) {
  const chat = useChat()
  const router = useRouter()
  const { isLoading, isCreator } = useSession()
  // Who the person is decides the page only when the pages differ; until the session is read there is nothing to choose from.
  const waiting = thenForBuyer !== undefined && isLoading
  const target = thenForBuyer === undefined || isCreator ? then : thenForBuyer
  useEffect(() => {
    if (waiting) return
    chat.open(conversationId)
    router.replace(target)
  }, [chat, conversationId, router, target, waiting])
  return <p className="p-8 text-center text-sm text-muted-foreground">Открываем сообщения…</p>
}
