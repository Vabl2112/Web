"use client"

import { type ClipboardEvent, useRef, useState } from "react"
import { ImagePlus } from "lucide-react"
import { FormAlert } from "@/components/auth/form-alert"
import { UploadButton } from "@/components/cabinet/upload-button"
import { ChosenPhotos, usePhotoDrop, usePhotoPicker } from "@/components/photo-picker"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { errorTextOf } from "@/lib/api/errors"
import { pastedImages } from "@/lib/media"
import { MAX_MESSAGE_LENGTH, MAX_MESSAGE_PHOTOS, type MessageContent, messageContent, messageProblem } from "@/lib/messaging"

interface MessageComposerProps {
  /** Sends the message; throws when the send failed. */
  onSend(content: MessageContent): Promise<void>
  placeholder?: string
  submitLabel?: string
  /** The text the box starts with, for a message that is prepared (the summary of the calculator). */
  initialText?: string
}

/**
 * The box to write a message: words, up to five photos (chosen, pasted or dropped on the window, ADR 0052) or both. The `clientMessageId` is made when the person
 * presses send and kept until the send succeeds: a retry after a failure carries the same id, so a message that did arrive is never
 * doubled; a changed message is a new one with a new id.
 */
export function MessageComposer({ onSend, placeholder = "Напишите сообщение", submitLabel = "Отправить", initialText = "" }: MessageComposerProps) {
  const [text, setText] = useState(initialText)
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
      setText("")
      picker.clear()
      pendingId.current = null
    } catch (error) {
      setFailure(errorTextOf(error))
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
      <Textarea
        value={text}
        // Read-only while the message is on its way: what is typed meanwhile would be wiped when the send succeeds.
        readOnly={busy}
        rows={3}
        maxLength={MAX_MESSAGE_LENGTH}
        placeholder={placeholder}
        className={over ? "border-ring ring-[3px] ring-ring/50" : undefined}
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
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <UploadButton label="Добавить фото" icon={<ImagePlus aria-hidden className="size-5" />} busy={picker.busy} disabled={busy || picker.full} onFiles={add} />
          {/* A phone has no such keys; what is going on is said there too. */}
          <span role="status">{picker.busy ? "Загружаем фото…" : over ? "Отпустите, чтобы добавить фото" : ""}</span>
          {picker.busy || over ? null : <span className="hidden sm:inline">Ctrl + Enter — отправить</span>}
        </div>
        <Button type="submit" disabled={busy || picker.busy || messageProblem(text, photoIds.length) !== null}>
          {busy ? "Отправляем…" : submitLabel}
        </Button>
      </div>
    </form>
  )
}
