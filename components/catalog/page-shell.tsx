import type { ReactNode } from "react"
import { Breadcrumbs } from "@/components/catalog/breadcrumbs"
import { SiteFrame } from "@/components/site-frame"
import type { CatalogQuery, Category } from "@/lib/catalog"
import { type SectionPath, sectionCrumbs, sectionTexts } from "@/lib/seo"
import { siteOrigin } from "@/lib/site"

interface PageShellProps {
  title: string
  description?: string
  /** The way to the page, above its title. */
  way?: ReactNode
  children: ReactNode
}

/** The frame of the catalog pages: the header of the site, the title of the page, the content and the footer. */
export function PageShell({ title, description, way, children }: PageShellProps) {
  return (
    <SiteFrame>
      <main className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:gap-6 sm:py-8">
        <div>
          {way}
          <h1 className="text-2xl font-bold text-balance text-foreground sm:text-3xl">{title}</h1>
          {description ? <p className="mt-1 text-muted-foreground max-sm:line-clamp-1 max-sm:text-sm">{description}</p> : null}
        </div>
        {children}
      </main>
    </SiteFrame>
  )
}

interface SectionShellProps {
  section: SectionPath
  categories: Category[]
  query: CatalogQuery
  children: ReactNode
}

/** The frame of a page of a section: the title and the words of the section, or of the category it shows, and the way back from there. */
export async function SectionShell({ section, categories, query, children }: SectionShellProps) {
  const { heading, description } = sectionTexts(section, categories, query)
  return (
    <PageShell title={heading} description={description} way={<Breadcrumbs origin={await siteOrigin()} crumbs={sectionCrumbs(section, categories, query)} />}>
      {children}
    </PageShell>
  )
}
