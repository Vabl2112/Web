"use client"

import { type ReactNode, createContext, useContext, useEffect, useMemo, useState } from "react"
import { PartNotLoaded } from "@/components/bottom-notice"
import { isWideNow } from "@/hooks/use-mobile"
import { useSession } from "@/lib/auth/session"
import { chatEntryOf, stateWithChat } from "@/lib/chat-history"
import { useLazyPart } from "@/lib/lazy-part"

const loadWindow = () => import("@/components/messaging/chat-window").then((module) => module.ChatWindow)

interface Chat {
  /** Opens the chat window on the list of conversations, or straight on one conversation. */
  open(conversationId?: string): void
  close(): void
}

const NOWHERE: Chat = { open: () => {}, close: () => {} }
const ChatContext = createContext<Chat>(NOWHERE)

export const useChat = () => useContext(ChatContext)

interface ChatState {
  isOpen: boolean
  conversationId: string | null
  /** The window stands in the history of the browser, so «назад» closes it. */
  inHistory: boolean
}

const CLOSED: ChatState = { isOpen: false, conversationId: null, inHistory: false }

/** A new entry of the history with the chat on it; the address stays the one of the page. */
function pushEntry(conversationId: string | null) {
  const depth = (chatEntryOf(window.history.state)?.depth ?? 0) + 1
  window.history.pushState(stateWithChat({ conversationId, depth }), "")
}

/**
 * Keeps the chat window above every page: it stays open while the person moves between pages, and anything can open it (the envelope in
 * the header, the cabinet, a message just sent). The conversations have no page of their own; a link from an e-mail opens the window.
 *
 * On a narrow screen the window takes the whole of it and looks like a page, so it behaves like one (ADR 0061): it has its entries in the
 * history of the browser, «назад» of the phone leads from a conversation to the list and from the list to the page, and a page opened
 * from the chat leads back to the chat. A wide window is a window over the page, and the history does not know of it.
 */
export function ChatProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ChatState>(CLOSED)
  // A guest has no messages, so the code of the window comes only to a person who has signed in, right after the page.
  const { account } = useSession()
  const { part: ChatWindow, failed } = useLazyPart(loadWindow, account !== null)

  useEffect(() => {
    const follow = (historyState: unknown) => {
      const entry = chatEntryOf(historyState)
      setState((current) => {
        if (entry) return { isOpen: true, conversationId: entry.conversationId, inHistory: true }
        return current.inHistory ? { ...current, isOpen: false, inHistory: false } : current
      })
    }
    // A page that is loaded again (a phone unloads the tabs it does not show) opens with the chat it had.
    follow(window.history.state)
    const onBack = (event: PopStateEvent) => follow(event.state)
    window.addEventListener("popstate", onBack)
    return () => window.removeEventListener("popstate", onBack)
  }, [])

  const chat = useMemo(() => {
    const show = (conversationId: string | null) => {
      const inHistory = !isWideNow()
      if (inHistory) pushEntry(conversationId)
      setState({ isOpen: true, conversationId, inHistory })
    }
    return {
      open: (conversationId?: string) => show(conversationId ?? null),
      close: () => {
        const entry = chatEntryOf(window.history.state)
        if (entry) window.history.go(-entry.depth)
        setState((current) => ({ ...current, isOpen: false, inHistory: false }))
      },
      /** A link of the window leads to another page: the entry stays, and «назад» from that page opens the chat again. */
      leave: () => setState((current) => ({ ...current, isOpen: false })),
      select: (conversationId: string | null) => {
        const entry = chatEntryOf(window.history.state)
        if (conversationId !== null || entry === null) return show(conversationId)
        // The arrow back: the list is the entry before, or takes the place of a conversation that was opened straight.
        if (entry.depth > 1) return window.history.back()
        window.history.replaceState(stateWithChat({ conversationId: null, depth: entry.depth }), "")
        setState({ isOpen: true, conversationId: null, inHistory: true })
      },
    }
  }, [])

  return (
    <ChatContext value={chat}>
      {children}
      {ChatWindow ? (
        <ChatWindow isOpen={state.isOpen} conversationId={state.conversationId} onClose={chat.close} onLeave={chat.leave} onSelect={chat.select} />
      ) : null}
      {failed && state.isOpen ? <PartNotLoaded what="Сообщения не открылись." /> : null}
    </ChatContext>
  )
}
