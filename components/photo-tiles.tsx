"use client"

import { type CSSProperties, useState } from "react"
import { EggImage } from "@/components/egg-image"
import { ImageViewer } from "@/components/image-viewer"
import type { ImageRef } from "@/lib/image-srcset"
import { cn } from "@/lib/utils"

interface PhotoTilesProps {
  photos: ImageRef[]
  /** What the row is, for a screen reader. */
  label: string
  /** The title under every photo in the viewer; without one there is only the counter. */
  title?: string
  /** The columns of the row. */
  className?: string
  /** The width a tile takes on the page, for the choice of a variant. */
  sizes: string
  /** The shape of the tiles, a square by default. */
  tileStyle?: CSSProperties
}

/** Photos as a row of tiles; a click opens one on the whole screen with the arrows to the others (ADR 0035). */
export function PhotoTiles({ photos, label, title, className, sizes, tileStyle }: PhotoTilesProps) {
  const [open, setOpen] = useState<number | null>(null)
  if (photos.length === 0) return null
  const keyOf = (photo: ImageRef, at: number) => photo.variants[0]?.url ?? String(at)
  return (
    <>
      <ul aria-label={label} className={cn("grid gap-2", className)}>
        {photos.map((photo, at) => (
          <li key={keyOf(photo, at)}>
            <button
              type="button"
              className="block aspect-square w-full cursor-zoom-in overflow-hidden rounded-lg border border-border bg-muted"
              style={tileStyle}
              aria-label={`Открыть фото ${at + 1} из ${photos.length}`}
              onClick={() => setOpen(at)}
            >
              <EggImage image={photo} alt="" sizes={sizes} className="size-full object-cover" />
            </button>
          </li>
        ))}
      </ul>
      <ImageViewer
        items={photos.map((photo, at) => ({ id: keyOf(photo, at), image: photo, title }))}
        index={open}
        onIndexChange={setOpen}
        noun="Фото"
      />
    </>
  )
}
