import { Fragment } from "react"
import { ChevronRight } from "lucide-react"
import { CityLink } from "@/components/city-link"
import { JsonLd } from "@/components/json-ld"
import { breadcrumbLd } from "@/lib/json-ld"
import type { Crumb } from "@/lib/seo"

interface BreadcrumbsProps {
  /** The origin of the site, for the absolute addresses that the search engines want. */
  origin: string
  crumbs: Crumb[]
  /** The page itself when the title below says it already: only the search engines get it as the last step. */
  current?: string
}

/** The way to a page above its title, each step a link; the same way goes to the search engines (ADR 0051). */
export function Breadcrumbs({ origin, crumbs, current }: BreadcrumbsProps) {
  if (crumbs.length === 0) return null
  return (
    <nav aria-label="Вы здесь">
      <ol className="flex flex-wrap items-center gap-x-1 gap-y-0.5 text-sm text-muted-foreground">
        {crumbs.map((crumb, at) => (
          <Fragment key={crumb.href ?? crumb.name}>
            {at > 0 ? (
              <li aria-hidden>
                <ChevronRight className="size-3.5" />
              </li>
            ) : null}
            <li>
              {crumb.href ? (
                <CityLink href={crumb.href} className="inline-block py-1 transition-colors hover:text-foreground">
                  {crumb.name}
                </CityLink>
              ) : (
                <span aria-current="page" className="inline-block py-1">
                  {crumb.name}
                </span>
              )}
            </li>
          </Fragment>
        ))}
      </ol>
      <JsonLd data={breadcrumbLd(origin, current ? [...crumbs, { name: current }] : crumbs)} />
    </nav>
  )
}
