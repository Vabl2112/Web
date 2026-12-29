"use client"

import { useEffect, useRef, useState } from "react"
import { EggImage } from "@/components/egg-image"
import { ImageViewer } from "@/components/image-viewer"
import { quoted } from "@/lib/format"
import type { ImageRef } from "@/lib/image-srcset"
import { cn } from "@/lib/utils"

const photoAt = (frame: HTMLElement) => Math.round(frame.scrollLeft / Math.max(1, frame.clientWidth))

/**
 * The photos of one listing. A computer has the first one large and the others as squares in two columns. A narrow screen has one frame
 * and the photos are swiped in it, so that the title and the price stay on the first screen however many photos there are (ADR 0061).
 * A click opens a photo on the whole screen with the arrows to the others (ADR 0035).
 */
export function ListingPhotos({ photos, title }: { photos: ImageRef[]; title: string }) {
  const [open, setOpen] = useState<number | null>(null)
  const [seen, setSeen] = useState(0)
  const frame = useRef<HTMLUListElement>(null)
  // The photos can be swiped before the scripts of the page have come, and nobody tells of that scroll afterwards.
  useEffect(() => {
    if (frame.current) setSeen(photoAt(frame.current))
  }, [])
  if (photos.length === 0) return null
  return (
    <div className="relative">
      <ul
        ref={frame}
        className="flex snap-x snap-mandatory overflow-x-auto rounded-2xl [scrollbar-width:none] lg:grid lg:grid-cols-2 lg:gap-3 lg:overflow-visible lg:rounded-none [&::-webkit-scrollbar]:hidden"
        onScroll={({ currentTarget }) => setSeen(photoAt(currentTarget))}
      >
        {photos.map((photo, at) => (
          <li key={photo.variants[0]?.url ?? at} className={cn("w-full shrink-0 snap-center lg:w-auto", at === 0 && "lg:col-span-2")}>
            <button
              type="button"
              className={cn(
                "block aspect-square max-h-[75dvh] w-full cursor-zoom-in overflow-hidden border border-border bg-muted outline-ring focus-visible:outline-3 focus-visible:-outline-offset-3 sm:aspect-[4/3] lg:max-h-none lg:rounded-2xl",
                at === 0 ? "rounded-l-2xl lg:aspect-auto" : "lg:aspect-square",
                at === photos.length - 1 && "rounded-r-2xl",
              )}
              aria-label={at === 0 ? `Открыть фото ${quoted(title)} на весь экран` : `Открыть фото ${at + 1} из ${photos.length}`}
              onClick={() => setOpen(at)}
            >
              <EggImage
                image={photo}
                alt={at === 0 ? title : ""}
                sizes={at === 0 ? "(min-width: 1152px) 544px, (min-width: 1024px) 50vw, 100vw" : "(min-width: 1152px) 266px, (min-width: 1024px) 25vw, 100vw"}
                priority={at === 0}
                className={cn("size-full object-cover", at === 0 && "lg:h-auto")}
              />
            </button>
          </li>
        ))}
      </ul>
      {photos.length > 1 ? (
        <span aria-hidden className="absolute right-3 bottom-3 rounded-full bg-black/60 px-2.5 py-1 text-xs text-white tabular-nums lg:hidden">
          {Math.min(seen, photos.length - 1) + 1} / {photos.length}
        </span>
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
