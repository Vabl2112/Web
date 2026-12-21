"use client"

import { MessagesSquare } from "lucide-react"
import { ConversationList } from "@/components/messaging/conversation-list"
import { ConversationThread } from "@/components/messaging/conversation-thread"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { useIsWide } from "@/hooks/use-mobile"
import { useSession } from "@/lib/auth/session"
import { useFeatures } from "@/lib/features"
import { useConversations } from "@/lib/messaging-hooks"

interface ChatWindowProps {
  isOpen: boolean
  /** The conversation on the screen; `null` is the list of them. */
  conversationId: string | null
  onClose(): void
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
 * one shows one at a time with the way back to the list. Nothing is drawn for a guest or while messaging is off (AC-45).
 */
export function ChatWindow({ isOpen, conversationId, onClose, onSelect }: ChatWindowProps) {
  const { messaging } = useFeatures()
  const { account } = useSession()
  const wide = useIsWide()
  if (!messaging || account === null) return null
  const thread =
    conversationId === null ? null : (
      <ConversationThread conversationId={conversationId} onBack={() => onSelect(null)} onNavigate={onClose} showBack={!wide} />
    )
  return (
    <Dialog open={isOpen} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent
        className={
          wide
            ? "flex h-[min(720px,90dvh)] flex-row gap-0 overflow-hidden p-0 sm:max-w-4xl"
            : "flex h-[min(680px,90dvh)] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg"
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
