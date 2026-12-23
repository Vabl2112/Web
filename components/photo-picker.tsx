"use client"

import { useState } from "react"
import { X } from "lucide-react"
import { EggImage } from "@/components/egg-image"
import { Button } from "@/components/ui/button"
import { errorTextOf } from "@/lib/api/errors"
import { type MediaUpload, imageFileProblem, uploadImage } from "@/lib/media"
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
    const fitting = files.slice(0, max - photos.length)
    const problem = fitting.map(imageFileProblem).find((found) => found !== null)
    if (problem) return setFailure(problem)
    setFailure(files.length > fitting.length ? `Не больше ${max} фото: лишние не добавлены.` : null)
    setBusy(true)
    try {
      for (const file of fitting) {
        const added = await uploadImage(file)
        setPhotos((current) => [...current, added])
      }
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

interface ChosenPhotosProps {
  picker: PhotoPicker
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
