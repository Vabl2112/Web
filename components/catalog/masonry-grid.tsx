import Link from "@/components/link"
import { EggImage } from "@/components/egg-image"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { initialsOf } from "@/lib/auth/initials"
import { quoted } from "@/lib/format"
import type { ImageRef } from "@/lib/image-srcset"
import { plainClick } from "@/lib/plain-click"
import { cn } from "@/lib/utils"

export interface MasonryTile {
  id: string
  image: ImageRef
  title?: string
  /** Who made the work; shown on the tile when the pointer is over it (or the keyboard focus is on it). */
  author?: { name: string; avatar?: ImageRef }
  /** Where the tile leads; a tile without it is only a picture. */
  href?: string
}

const TILE =
  "group relative block overflow-hidden rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

function Caption({ tile }: { tile: MasonryTile }) {
  if (!tile.author && !tile.title) return null
  return (
    <>
      <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100" />
      <span className="pointer-events-none absolute inset-x-0 bottom-0 flex translate-y-full items-center gap-2 p-4 transition-transform duration-300 group-hover:translate-y-0 group-focus-visible:translate-y-0">
        {tile.author ? (
          <>
            <Avatar className="size-8 shrink-0 border-2 border-white">
              {tile.author.avatar ? (
                <EggImage image={tile.author.avatar} alt="" sizes="32px" className="size-full object-cover" />
              ) : (
                <AvatarFallback className="text-xs">{initialsOf(tile.author.name)}</AvatarFallback>
              )}
            </Avatar>
            <span className="min-w-0 truncate text-sm font-medium text-white">{tile.author.name}</span>
          </>
        ) : (
          <span className="min-w-0 truncate text-sm font-medium text-white">{tile.title}</span>
        )}
      </span>
    </>
  )
}

/** How many columns of [columns] this many tiles fill: nine in four columns would stand as three threes and an empty fourth. */
export const filledColumns = (tiles: number, columns: number) => (tiles === 0 ? columns : Math.ceil(tiles / Math.ceil(tiles / columns)))

const WIDE = ["", "max-w-sm lg:columns-1", "max-w-2xl lg:columns-2", "lg:columns-3", "lg:columns-4"]
const MIDDLE = ["", "md:columns-1", "md:columns-2", "md:columns-3"]

/** How wide a tile is, for the choice of a file: the page stops growing at 1280 px, and a few works stand in narrower columns. */
const WIDE_SIZES = ["", "384px", "330px", "410px", "300px"]
const MIDDLE_SIZES = ["", "100vw", "50vw", "33vw"]
const sizesOf = (tiles: number) =>
  `(min-width: 1280px) ${WIDE_SIZES[filledColumns(tiles, 4)]}, (min-width: 1024px) ${tiles <= 2 ? WIDE_SIZES[tiles] : `${Math.round(100 / filledColumns(tiles, 4))}vw`}, ` +
  `(min-width: 768px) ${MIDDLE_SIZES[filledColumns(tiles, 3)]}, ${tiles === 1 ? "100vw" : "50vw"}`

/**
 * Works in columns, like a board of pictures. The height of a tile comes from the size of its image (`width` and `height` go to the
 * `<img>`), so the page does not jump while the pictures load, and the columns are plain CSS. A tile lifts its picture and shows who
 * made the work when the pointer is over it. A few works take as many columns as they fill, so no column stands empty. With `onOpen` a plain click opens the work on the whole screen (ADR 0035): a tile with
 * `href` stays a link for a new tab, a tile without it becomes a button. With `first` the board starts the page, so its first picture
 * does not wait for the rest.
 */
export function MasonryGrid({ tiles, onOpen, first = false }: { tiles: MasonryTile[]; onOpen?: (index: number) => void; first?: boolean }) {
  const sizes = sizesOf(tiles.length)
  return (
    <ul
      className={cn(
        "gap-4",
        tiles.length === 1 ? "columns-1" : "columns-2",
        MIDDLE[filledColumns(tiles.length, 3)],
        WIDE[filledColumns(tiles.length, 4)],
      )}
    >
      {tiles.map((tile, index) => {
        const picture = (
          <EggImage
            image={tile.image}
            alt={tile.title ?? ""}
            sizes={sizes}
            priority={first && index === 0}
            className="h-auto w-full transition-transform duration-300 group-hover:scale-105 group-focus-visible:scale-105"
          />
        )
        const label = tile.title ?? tile.author?.name
        return (
          // Padding, not a margin: Safari carries the margin of the last tile of a column over to the top of the next one.
          <li key={tile.id} className="break-inside-avoid pb-4">
            {tile.href ? (
              // A picture without a title would be a link without a name for a screen reader.
              <Link
                href={tile.href}
                aria-label={label ? undefined : "Открыть работу"}
                className={TILE}
                onClick={
                  onOpen
                    ? (event) => {
                        if (!plainClick(event)) return
                        event.preventDefault()
                        onOpen(index)
                      }
                    : undefined
                }
              >
                {picture}
                <Caption tile={tile} />
              </Link>
            ) : onOpen ? (
              <button
                type="button"
                aria-label={tile.title ? `Открыть работу ${quoted(tile.title)}` : "Открыть работу"}
                className={`${TILE} w-full cursor-zoom-in text-left`}
                onClick={() => onOpen(index)}
              >
                {picture}
                <Caption tile={tile} />
              </button>
            ) : (
              <div className="group relative overflow-hidden rounded-xl">
                {picture}
                <Caption tile={tile} />
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
