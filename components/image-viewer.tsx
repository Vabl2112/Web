"use client"

import * as DialogPrimitive from "@radix-ui/react-dialog"
import { ChevronLeft, ChevronRight, X } from "lucide-react"
import { type ReactNode, type TouchEvent, useEffect, useRef } from "react"
import { EggImage } from "@/components/egg-image"
import { CloseOnBack } from "@/components/ui/close-on-back"
import type { ImageRef } from "@/lib/image-srcset"
import { swipeStep, viewerCounter } from "@/lib/image-viewer"

export interface ViewerItem {
  id: string
  image: ImageRef
  /** The name of the picture, under it and for a screen reader. */
  title?: string
  /** More under the title: who made the work and the way to the showcase. */
  details?: ReactNode
}

interface ImageViewerProps {
  items: ViewerItem[]
  /** The picture on screen; `null` while the viewer is closed. */
  index: number | null
  onIndexChange: (index: number | null) => void
  /** What a picture is called when it has no title: «Работа» or «Фото». */
  noun?: string
  /** More pictures can be loaded after the last one: the counter says so, and `onReachEnd` is called on the last picture. */
  hasMore?: boolean
  onReachEnd?: () => void
}

const ROUND_BUTTON =
  "flex size-11 items-center justify-center rounded-full bg-black/50 text-white transition-colors hover:bg-black/70 " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"

/**
 * A picture on the whole screen over a dark backdrop (ADR 0035): the counter, the arrows and the keys ← and → to the neighbours, a swipe
 * on a phone, and the title under the picture. The cross, Esc and a click on the backdrop close it; the focus stays inside while it is
 * open and goes back to the tile afterwards. The picture takes every variant with `sizes="100vw"`, so the browser picks a large one, and
 * the neighbours load in advance.
 */
export function ImageViewer({ items, index, onIndexChange, noun = "Работа", hasMore = false, onReachEnd }: ImageViewerProps) {
  const open = index !== null && index >= 0 && index < items.length
  const current = open ? items[index] : undefined
  const atEnd = open && index === items.length - 1
  const touch = useRef<{ x: number; y: number } | null>(null)
  // The viewer has no trigger of its own, so it remembers what had the focus (the tile) and gives the focus back to it on close.
  const returnFocus = useRef<HTMLElement | null>(null)
  // The callback may be a new function on every render; the effect asks for more once per arrival at the last picture.
  const reachEnd = useRef(onReachEnd)
  useEffect(() => {
    reachEnd.current = onReachEnd
  })
  useEffect(() => {
    if (atEnd && hasMore) reachEnd.current?.()
  }, [atEnd, hasMore, items.length])

  if (!open || !current) return null

  const position = index
  const canBack = position > 0
  const canForward = position < items.length - 1
  const step = (by: number) => {
    const next = position + by
    if (next >= 0 && next < items.length) onIndexChange(next)
  }
  const counter = viewerCounter(position, items.length, hasMore)
  const name = current.title ?? noun

  const onTouchStart = (event: TouchEvent) => {
    const finger = event.touches[0]
    touch.current = finger ? { x: finger.clientX, y: finger.clientY } : null
  }
  const onTouchEnd = (event: TouchEvent) => {
    const start = touch.current
    const finger = event.changedTouches[0]
    touch.current = null
    if (!start || !finger) return
    const by = swipeStep(finger.clientX - start.x, finger.clientY - start.y)
    if (by !== 0) step(by)
  }

  return (
    <DialogPrimitive.Root open onOpenChange={(stillOpen) => (stillOpen ? undefined : onIndexChange(null))}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/90 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-50 flex flex-col text-white outline-none"
          onOpenAutoFocus={() => {
            returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            returnFocus.current?.focus()
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft") step(-1)
            if (event.key === "ArrowRight") step(1)
          }}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          <CloseOnBack />
          <DialogPrimitive.Title className="sr-only">{`${name}, ${counter}`}</DialogPrimitive.Title>
          <div className="flex items-center justify-between gap-4 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
            <span className="text-sm text-white/80 tabular-nums" aria-hidden>
              {items.length > 1 || hasMore ? counter : ""}
            </span>
            <DialogPrimitive.Close className={ROUND_BUTTON} aria-label="Закрыть">
              <X aria-hidden className="size-5" />
            </DialogPrimitive.Close>
          </div>
          {/* A click on the dark space around the picture closes the viewer, as a click on the backdrop. */}
          <div
            className="relative flex min-h-0 flex-1 items-center justify-center px-2 sm:px-20"
            onClick={(event) => (event.target === event.currentTarget ? onIndexChange(null) : undefined)}
          >
            <EggImage
              key={current.id}
              image={current.image}
              alt={current.title ?? ""}
              sizes="100vw"
              loading="eager"
              className="h-auto max-h-full w-auto max-w-full object-contain select-none"
            />
            {canBack ? (
              <button type="button" className={`${ROUND_BUTTON} absolute left-2 sm:left-4`} aria-label="Предыдущая" onClick={() => step(-1)}>
                <ChevronLeft aria-hidden className="size-6" />
              </button>
            ) : null}
            {canForward ? (
              <button type="button" className={`${ROUND_BUTTON} absolute right-2 sm:right-4`} aria-label="Следующая" onClick={() => step(1)}>
                <ChevronRight aria-hidden className="size-6" />
              </button>
            ) : null}
          </div>
          <div className="flex min-h-14 flex-col items-center gap-2 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] text-center">
            {current.title ? <p className="max-w-2xl text-base font-medium text-balance">{current.title}</p> : null}
            {current.details}
          </div>
          {/* The neighbours, so the next arrow shows the picture at once. */}
          <div hidden>
            {[items[position - 1], items[position + 1]].map((neighbour) =>
              neighbour ? <EggImage key={neighbour.id} image={neighbour.image} alt="" sizes="100vw" loading="eager" /> : null,
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
