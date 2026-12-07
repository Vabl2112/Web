import type { ReactNode } from "react"
import { SiteFrame } from "@/components/site-frame"

interface PageShellProps {
  title: string
  description?: string
  children: ReactNode
}

/** The frame of the catalog pages: the header of the site, the title of the page, the content and the footer. */
export function PageShell({ title, description, children }: PageShellProps) {
  return (
    <SiteFrame>
      <main className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:py-8">
        <div>
          <h1 className="text-2xl font-bold text-balance text-foreground sm:text-3xl">{title}</h1>
          {description ? <p className="mt-1 text-muted-foreground">{description}</p> : null}
        </div>
        {children}
      </main>
    </SiteFrame>
  )
}
