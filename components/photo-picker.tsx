"use client"

import { useEffect, useEffectEvent, useRef, useState } from "react"
import { X } from "lucide-react"
import { EggImage } from "@/components/egg-image"
import { Button } from "@/components/ui/button"
import { ShownError, errorTextOf } from "@/lib/api/errors"
import { type MediaUpload, chooseImages, uploadImage } from "@/lib/media"
import { cn } from "@/lib/utils"

export interface PhotoPicker {
  photos: MediaUpload[]
  /** A photo is on its way to the server. */
  busy: boolean
  failure: string | null
  full: boolean
  add(files: File[]): Promise<void>
  remove(id: string): void
  clear(): void
}

/** The photos that a person adds to what they write: uploaded as they are chosen, at most `max`, and used by their ids when it is sent. */
export function usePhotoPicker(max: number): PhotoPicker {
  const [photos, setPhotos] = useState<MediaUpload[]>([])
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const add = async (files: File[]) => {
    if (busy) return setFailure("Предыдущее фото ещё загружается: добавьте это чуть позже.")
    const { fitting, note } = chooseImages(files, photos.length, max)
    setFailure(note)
    if (fitting.length === 0) return
    setBusy(true)
    try {
      const refused: string[] = []
      for (const file of fitting) {
        try {
          const added = await uploadImage(file)
          setPhotos((current) => [...current, added])
        } catch (error) {
          // One photo that this browser cannot read does not hold back the others.
          if (!(error instanceof ShownError)) throw error
          refused.push(error.message)
        }
      }
      if (refused.length > 0) setFailure([note, ...refused].filter(Boolean).join(" "))
    } catch (error) {
      setFailure(errorTextOf(error))
    } finally {
      setBusy(false)
    }
  }

  return {
    photos,
    busy,
    failure,
    full: photos.length >= max,
    add,
    remove: (id) => {
      setFailure(null)
      setPhotos((current) => current.filter((photo) => photo.id !== id))
    },
    clear: () => {
      setFailure(null)
      setPhotos([])
    },
  }
}

/**
 * Takes the files that are dropped anywhere on the window around the box: without it the browser opens a dropped picture in place of the
 * page, and what has been typed is gone. Returns the ref for the box and whether files are held over the window now.
 */
export function usePhotoDrop<T extends HTMLElement>(onDrop: (files: File[]) => void) {
  const box = useRef<T>(null)
  const [over, setOver] = useState(false)
  const take = useEffectEvent(onDrop)

  useEffect(() => {
    const zone = box.current?.closest<HTMLElement>('[role="dialog"]') ?? box.current
    if (!zone) return
    // A picture of the page itself that is dragged a little and let go is not a new photo.
    let fromPage = false
    // Every element on the way fires its own pair of enter and leave.
    let depth = 0
    const holds = (event: DragEvent) => event.dataTransfer?.types.includes("Files") === true

    const listeners = new AbortController()
    const { signal } = listeners
    document.addEventListener("dragstart", () => (fromPage = true), { signal })
    document.addEventListener("dragend", () => (fromPage = false), { signal })
    zone.addEventListener(
      "dragenter",
      (event) => {
        if (!holds(event)) return
        depth += 1
        setOver(!fromPage)
      },
      { signal },
    )
    zone.addEventListener(
      "dragleave",
      (event) => {
        if (!holds(event)) return
        depth = Math.max(0, depth - 1)
        if (depth === 0) setOver(false)
      },
      { signal },
    )
    zone.addEventListener("dragover", (event) => (holds(event) ? event.preventDefault() : undefined), { signal })
    zone.addEventListener(
      "drop",
      (event) => {
        if (!holds(event)) return
        event.preventDefault()
        depth = 0
        setOver(false)
        if (!fromPage) take(Array.from(event.dataTransfer?.files ?? []))
      },
      { signal },
    )
    return () => listeners.abort()
  }, [])

  return { box, over }
}

interface ChosenPhotosProps {
  picker: Pick<PhotoPicker, "photos" | "busy" | "remove">
  /** What the photos were chosen for is being sent: none can be taken away now. */
  disabled?: boolean
  /** The size of a square. */
  className?: string
}

/** The chosen photos before they are sent; any of them can be taken away. */
export function ChosenPhotos({ picker, disabled = false, className = "size-24" }: ChosenPhotosProps) {
  if (picker.photos.length === 0) return null
  return (
    <ul aria-label="Выбранные фото" className="flex flex-wrap gap-2">
      {picker.photos.map((photo, at) => (
        <li key={photo.id} className="relative">
          <EggImage image={photo.image} alt={`Фото ${at + 1}`} sizes="96px" className={cn("rounded-lg border border-border object-cover", className)} />
          <Button
            type="button"
            variant="secondary"
            size="icon"
            className="absolute top-1 right-1 size-7 rounded-full"
            aria-label={`Убрать фото ${at + 1}`}
            disabled={disabled || picker.busy}
            onClick={() => picker.remove(photo.id)}
          >
            <X aria-hidden className="size-4" />
          </Button>
        </li>
      ))}
    </ul>
  )
}
