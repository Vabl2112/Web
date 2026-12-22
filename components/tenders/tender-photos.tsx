"use client"

import { useState } from "react"
import { EggImage } from "@/components/egg-image"
import { ImageViewer } from "@/components/image-viewer"
import type { ImageRef } from "@/lib/image-srcset"

/** The examples of the buyer as a row of squares; a click opens one on the whole screen with the arrows to the others (ADR 0035). */
export function TenderPhotos({ photos, title }: { photos: ImageRef[]; title: string }) {
  const [open, setOpen] = useState<number | null>(null)
  if (photos.length === 0) return null
  return (
    <>
      <ul aria-label="Фото к заявке" className="grid max-w-2xl grid-cols-3 gap-2 sm:grid-cols-5">
        {photos.map((photo, at) => (
          <li key={photo.variants[0]?.url ?? at}>
            <button
              type="button"
              className="block w-full cursor-zoom-in overflow-hidden rounded-lg border border-border bg-muted"
              aria-label={`Открыть фото ${at + 1} из ${photos.length}`}
              onClick={() => setOpen(at)}
            >
              <EggImage image={photo} alt="" sizes="(min-width: 640px) 130px, 33vw" className="aspect-square w-full object-cover" />
            </button>
          </li>
        ))}
      </ul>
      <ImageViewer
        items={photos.map((photo, at) => ({ id: photo.variants[0]?.url ?? String(at), image: photo, title }))}
        index={open}
        onIndexChange={setOpen}
        noun="Фото"
      />
    </>
  )
}
