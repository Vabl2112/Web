"use client"

import { useRef } from "react"
import { Button } from "@/components/ui/button"
import { IMAGE_TYPES } from "@/lib/media"

interface UploadButtonProps {
  label: string
  busy?: boolean
  disabled?: boolean
  /** One image is chosen. */
  onFile?(file: File): void
  /** Several images may be chosen at once (the works of a portfolio, ADR 0041); they are handed over together. */
  onFiles?(files: File[]): void
}

/**
 * The button that opens the file chooser for one image, or for several with `onFiles`. The choice is handed over and cleared, so the same
 * file can be chosen again.
 */
export function UploadButton({ label, busy = false, disabled = false, onFile, onFiles }: UploadButtonProps) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={input}
        type="file"
        accept={IMAGE_TYPES.join(",")}
        multiple={onFiles !== undefined}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          const files = Array.from(event.target.files ?? [])
          event.target.value = ""
          if (files.length === 0) return
          if (onFiles) onFiles(files)
          else onFile?.(files[0]!)
        }}
      />
      <Button type="button" variant="outline" disabled={busy || disabled} onClick={() => input.current?.click()}>
        {busy ? "Загружаем…" : label}
      </Button>
    </>
  )
}
