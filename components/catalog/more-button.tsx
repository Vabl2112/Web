import type { MouseEvent } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { plainClick } from "@/lib/plain-click"

interface MoreButtonProps {
  hasMore: boolean
  loading: boolean
  failure: string | null
  /** The address of the rest of the list, when it has one: a search engine and a new tab follow it, a click adds to the list in place. */
  href?: string
  onMore(): void
}

/** The end of a list: "Show more" while there is a next page, and the reason when loading it failed. */
export function MoreButton({ hasMore, loading, failure, href, onMore }: MoreButtonProps) {
  if (!hasMore && failure === null) return null
  const label = loading ? "Загружаем…" : "Показать ещё"
  const follow = (event: MouseEvent) => {
    if (!plainClick(event)) return
    event.preventDefault()
    if (!loading) onMore()
  }
  return (
    <div className="flex flex-col items-center gap-2">
      {failure ? (
        <p role="alert" className="text-sm text-destructive">
          {failure}
        </p>
      ) : null}
      {hasMore && href ? (
        <Button asChild variant="outline">
          <Link href={href} prefetch={false} aria-disabled={loading} onClick={follow}>
            {label}
          </Link>
        </Button>
      ) : null}
      {hasMore && !href ? (
        <Button variant="outline" onClick={onMore} disabled={loading}>
          {label}
        </Button>
      ) : null}
    </div>
  )
}

/** The way back from the middle of a list, which «Показать ещё» opens in a new tab, to its start. */
export function ListStart({ href }: { href: string }) {
  return (
    <Link href={href} className="w-fit text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
      К началу списка
    </Link>
  )
}

export function EmptyState({ children }: { children: string }) {
  return <p className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground">{children}</p>
}
