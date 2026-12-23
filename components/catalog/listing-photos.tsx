"use client"

import { useState } from "react"
import { EggImage } from "@/components/egg-image"
import { ImageViewer } from "@/components/image-viewer"
import type { ImageRef } from "@/lib/image-srcset"

const FRAME = "block w-full cursor-zoom-in overflow-hidden rounded-2xl border border-border bg-muted"

/**
 * The photos of one listing in rounded frames: the first one large, the others two in a row. A click opens a photo on the whole screen
 * with the arrows to the others (ADR 0035).
 */
export function ListingPhotos({ photos, title }: { photos: ImageRef[]; title: string }) {
  const [open, setOpen] = useState<number | null>(null)
  const [first, ...others] = photos
  if (!first) return null
  return (
    <div className="flex flex-col gap-3">
      <button type="button" className={FRAME} aria-label={`Открыть фото «${title}» на весь экран`} onClick={() => setOpen(0)}>
        <EggImage image={first} alt={title} sizes="(min-width: 1024px) 50vw, 100vw" priority className="h-auto w-full" />
      </button>
      {others.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3">
          {others.map((photo, at) => (
            <li key={photo.variants[0]?.url ?? at}>
              <button type="button" className={FRAME} aria-label={`Открыть фото ${at + 2} из ${photos.length}`} onClick={() => setOpen(at + 1)}>
                <EggImage image={photo} alt="" sizes="(min-width: 1024px) 25vw, 50vw" className="h-auto w-full" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <ImageViewer
        items={photos.map((photo, at) => ({ id: photo.variants[0]?.url ?? String(at), image: photo, title }))}
        index={open}
        onIndexChange={setOpen}
        noun="Фото"
      />
    </div>
  )
}
