"use client"

import type { CSSProperties } from "react"
import { MessagesSquare } from "lucide-react"
import { ConversationList } from "@/components/messaging/conversation-list"
import { ConversationThread } from "@/components/messaging/conversation-thread"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { useIsWide } from "@/hooks/use-mobile"
import { useVisibleArea } from "@/hooks/use-visible-area"
import { useSession } from "@/lib/auth/session"
import { useFeatures } from "@/lib/features"
import { useConversations } from "@/lib/messaging-hooks"

interface ChatWindowProps {
  isOpen: boolean
  /** The conversation on the screen; `null` is the list of them. */
  conversationId: string | null
  onClose(): void
  /** A link of the window leads to another page: the window gets out of the way. */
  onLeave(): void
  onSelect(conversationId: string | null): void
}

/** The right pane of a wide window before a conversation is chosen; with no conversation at all there is nothing to choose. */
function NoThread() {
  const { data } = useConversations()
  const none = data !== undefined && data.items.length === 0
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center text-muted-foreground">
      <MessagesSquare aria-hidden className="size-10" />
      <p>{none ? "Когда появится диалог, переписка откроется здесь." : "Выберите диалог слева, чтобы прочитать переписку и ответить."}</p>
    </div>
  )
}

/**
 * The messages in a window over the page, not on a page of their own: the list of conversations, and the conversation with the box to
 * answer. A wide screen shows both side by side, the chosen conversation marked in the list, as a messenger on a computer does; a narrow
 * one shows one at a time with the way back to the list. A phone gives it the whole screen, down to its keyboard: every line counts there.
 * Nothing is drawn for a guest or while messaging is off (AC-45).
 */
export function ChatWindow({ isOpen, conversationId, onClose, onLeave, onSelect }: ChatWindowProps) {
  const { messaging } = useFeatures()
  const { account } = useSession()
  const wide = useIsWide()
  const area = useVisibleArea(isOpen && !wide)
  if (!messaging || account === null) return null
  const thread =
    conversationId === null ? null : (
      <ConversationThread conversationId={conversationId} onBack={() => onSelect(null)} onNavigate={onLeave} showBack={!wide} />
    )
  return (
    <Dialog open={isOpen} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent
        // On a phone the window has its own entries in the history, and «назад» walks through them (`ChatProvider`).
        closeOnBack={wide}
        style={area ? ({ "--chat-top": `${area.top}px`, "--chat-height": `${area.height}px` } as CSSProperties) : undefined}
        className={
          wide
            ? "flex h-[min(720px,90dvh)] flex-row gap-0 overflow-hidden p-0 sm:max-w-4xl"
            : "flex h-[min(680px,90dvh)] flex-col gap-0 overflow-hidden p-0 max-sm:top-(--chat-top,0px) max-sm:left-0 max-sm:h-(--chat-height,100dvh) max-sm:max-w-none max-sm:translate-0 max-sm:rounded-none max-sm:border-0 sm:max-w-lg"
        }
      >
        <DialogTitle className="sr-only">Сообщения</DialogTitle>
        <DialogDescription className="sr-only">Ваши переписки: список диалогов и сообщения выбранного диалога.</DialogDescription>
        {wide ? (
          <>
            <div className="flex w-80 shrink-0 flex-col border-r border-border">
              <ConversationList onOpen={onSelect} activeId={conversationId} />
            </div>
            <div className="flex min-w-0 flex-1 flex-col">
              {thread ?? <NoThread />}
            </div>
          </>
        ) : (
          (thread ?? <ConversationList onOpen={onSelect} />)
        )}
      </DialogContent>
    </Dialog>
  )
}
