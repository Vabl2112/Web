"use client"

import { type ClipboardEvent, useRef, useState } from "react"
import { ImagePlus, SendHorizontal } from "lucide-react"
import { FormAlert } from "@/components/auth/form-alert"
import { UploadButton } from "@/components/cabinet/upload-button"
import { ChosenPhotos, usePhotoDrop, usePhotoPicker } from "@/components/photo-picker"
import { LimitedTextarea } from "@/components/limited-textarea"
import { Button } from "@/components/ui/button"
import { useDraft } from "@/hooks/use-draft"
import { errorTextOf } from "@/lib/api/errors"
import { pastedImages } from "@/lib/media"
import { MAX_MESSAGE_LENGTH, MAX_MESSAGE_PHOTOS, type MessageContent, messageContent, messageProblem } from "@/lib/messaging"
import { cn } from "@/lib/utils"

interface MessageComposerProps {
  /** Whom the message is for: what is typed and not sent is kept for this place (ADR 0061). */
  place: string
  /** Sends the message; throws when the send failed. */
  onSend(content: MessageContent): Promise<void>
  placeholder?: string
  submitLabel?: string
  /** The text the box starts with, for a message that is prepared (the summary of the calculator). */
  initialText?: string
  /** The box of the chat: on a phone the photo, the field and the arrow stand in one line and the field grows with the text. */
  inline?: boolean
  /** What is said about a message that was not sent, when the place of the box knows better. */
  errorText?(error: unknown): string
}

/**
 * The box to write a message: words, up to five photos (chosen, pasted or dropped on the window, ADR 0052) or both. The `clientMessageId` is made when the person
 * presses send and kept until the send succeeds: a retry after a failure carries the same id, so a message that did arrive is never
 * doubled; a changed message is a new one with a new id.
 */
export function MessageComposer({ place, onSend, errorText = errorTextOf, placeholder = "Напишите сообщение", submitLabel = "Отправить", initialText = "", inline = false }: MessageComposerProps) {
  const [text, setText, draft] = useDraft(place, initialText)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const picker = usePhotoPicker(MAX_MESSAGE_PHOTOS)
  const pendingId = useRef<string | null>(null)
  const photoIds = picker.photos.map(({ id }) => id)

  const send = async () => {
    if (busy || picker.busy) return
    const problem = messageProblem(text, photoIds.length)
    if (problem) return setFailure(problem)
    pendingId.current ??= crypto.randomUUID()
    setBusy(true)
    setFailure(null)
    try {
      await onSend(messageContent(text, photoIds, pendingId.current))
      draft.clear()
      picker.clear()
      pendingId.current = null
    } catch (error) {
      setFailure(errorText(error))
    } finally {
      setBusy(false)
    }
  }

  const add = (files: File[]) => {
    pendingId.current = null
    void picker.add(files)
  }

  const { box, over } = usePhotoDrop<HTMLFormElement>((files) => {
    if (!busy && files.length > 0) add(files)
  })

  const paste = (event: ClipboardEvent) => {
    const files = pastedImages(Array.from(event.clipboardData.files), event.clipboardData.getData("text/plain"))
    if (files.length === 0) return
    event.preventDefault()
    if (!busy) add(files)
  }

  return (
    <form
      ref={box}
      onSubmit={(event) => {
        event.preventDefault()
        void send()
      }}
      className="flex flex-col gap-2"
    >
      {failure ? <FormAlert message={failure} /> : null}
      {picker.failure ? <FormAlert message={picker.failure} /> : null}
      <ChosenPhotos
        picker={{
          ...picker,
          remove: (id) => {
            pendingId.current = null
            picker.remove(id)
          },
        }}
        disabled={busy}
        className="size-14 sm:size-18"
      />
      <div className={cn("grid gap-2", inline && "max-sm:grid-cols-[auto_minmax(0,1fr)_auto] max-sm:items-end max-sm:gap-y-0")}>
        <div className={inline ? "min-w-0 max-sm:col-start-2 max-sm:row-start-2" : undefined}>
          <LimitedTextarea
            value={text}
            limit={MAX_MESSAGE_LENGTH}
            // Read-only while the message is on its way: what is typed meanwhile would be wiped when the send succeeds.
            readOnly={busy}
            placeholder={placeholder}
            className={cn("min-h-20", inline && "max-h-40 max-sm:min-h-11", over && "border-ring ring-[3px] ring-ring/50")}
            aria-label={placeholder}
            onChange={(event) => {
              setText(event.target.value)
              pendingId.current = null
            }}
            onPaste={paste}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                event.preventDefault()
                void send()
              }
            }}
          />
        </div>
        <div className={cn("flex items-center gap-1 text-xs text-muted-foreground", inline && "max-sm:contents")}>
          <span className={inline ? "max-sm:col-start-1 max-sm:row-start-2" : undefined}>
            <UploadButton label="Добавить фото" icon={<ImagePlus aria-hidden className="size-5" />} busy={picker.busy} disabled={busy || picker.full} onFiles={add} />
          </span>
          {/* A phone has no such keys; what is going on is said there too. */}
          <span role="status" className={inline ? "max-sm:col-span-3 max-sm:row-start-1 max-sm:empty:hidden" : undefined}>
            {picker.busy ? "Загружаем фото…" : over ? "Отпустите, чтобы добавить фото" : ""}
          </span>
          {picker.busy || over ? null : <span className="hidden sm:inline">Ctrl + Enter — отправить</span>}
          <Button
            type="submit"
            className={cn("ml-auto", inline && "max-sm:col-start-3 max-sm:row-start-2 max-sm:size-11 max-sm:p-0")}
            disabled={busy || picker.busy || messageProblem(text, photoIds.length) !== null}
          >
            {inline ? <SendHorizontal aria-hidden className="size-5 sm:hidden" /> : null}
            <span className={inline ? "max-sm:sr-only" : undefined}>{busy ? "Отправляем…" : submitLabel}</span>
          </Button>
        </div>
      </div>
    </form>
  )
}
