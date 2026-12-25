import type { ReactNode } from "react"
import Link from "@/components/link"
import { ArrowRight } from "lucide-react"
import { CreatorList } from "@/components/catalog/creator-list"
import { ListingList } from "@/components/catalog/listing-list"
import { Button } from "@/components/ui/button"
import type { CatalogQuery, CreatorSummary, ListingSummary } from "@/lib/catalog"

interface FoundProps {
  title: string
  /** A line under the title, when the title does not say it all. */
  hint?: string
  /** The way to the whole list; none when everything found is here. */
  more?: { href: string; label: string }
  children: ReactNode
}

function Found({ title, hint, more, children }: FoundProps) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <div>
        <h2 className="text-lg font-semibold text-foreground sm:text-xl">{title}</h2>
        {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
      </div>
      {children}
      {more ? (
        <Button asChild variant="outline" className="gap-2 self-center">
          <Link href={more.href}>
            {more.label}
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        </Button>
      ) : null}
    </section>
  )
}

/** A few masters found beside the list the person is looking at, or in the common search (ADR 0061). */
export function FoundMasters({ items, query, ...head }: Omit<FoundProps, "children"> & { items: CreatorSummary[]; query: CatalogQuery }) {
  return (
    <Found {...head}>
      <CreatorList key={`masters-${JSON.stringify(query)}`} initial={{ items }} query={query} />
    </Found>
  )
}

/** The same for the services and goods. */
export function FoundListings({ items, query, ...head }: Omit<FoundProps, "children"> & { items: ListingSummary[]; query: CatalogQuery }) {
  return (
    <Found {...head}>
      <ListingList key={`listings-${JSON.stringify(query)}`} initial={{ items }} query={query} />
    </Found>
  )
}
