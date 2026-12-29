"use client"

import { type ReactNode, useEffect, useRef } from "react"
import Link from "@/components/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

export interface SectionNavItem {
  href: string
  label: string
  /** The item is current only on exactly this address, not on the addresses below it (the first item of a section). */
  exact?: boolean
  /** Something behind the label (how much waits there). */
  extra?: ReactNode
}

/** The look of one tab: the underline of the showcase tabs of the first prototype, so every row of sections of the site looks the same. */
export function sectionTabClass(active: boolean): string {
  return cn(
    "flex shrink-0 items-center gap-2 border-b-2 px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors",
    active ? "border-foreground text-foreground" : "border-transparent text-foreground hover:text-foreground/70",
  )
}

interface SectionNavProps {
  /** What the row is called for a screen reader. */
  label: string
  items: SectionNavItem[]
  /** Tabs that are not addresses (the button that opens the chat window), after the links. */
  children?: ReactNode
  /** Links after those tabs (the settings, the way to become a master). */
  tail?: SectionNavItem[]
}

/**
 * The tabs of a part of the site (the cabinet, the administration) as underlined links with the current one marked. Filters are pills
 * (`Chip`), sections are tabs. On a narrow screen the row scrolls sideways instead of breaking into lines, and the current tab is brought
 * into its middle, so a section from the end of the row does not open with its tab out of sight.
 */
export function SectionNav({ label, items, children, tail = [] }: SectionNavProps) {
  const pathname = usePathname()
  const row = useRef<HTMLElement>(null)
  useEffect(() => {
    const nav = row.current
    const current = nav?.querySelector('[aria-current="page"]')
    if (!nav || !current) return
    // The counts beside the names come later and make the row longer: it is brought to its place again then (ADR 0078).
    const observer = new ResizeObserver(() => {
      const outer = nav.getBoundingClientRect()
      const inner = current.getBoundingClientRect()
      nav.scrollLeft += inner.left - outer.left - (outer.width - inner.width) / 2
    })
    for (const tab of nav.children) observer.observe(tab)
    return () => observer.disconnect()
  }, [pathname])
  const link = (item: SectionNavItem) => {
    const active = item.exact ? pathname === item.href : pathname.startsWith(item.href)
    return (
      <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={sectionTabClass(active)}>
        <span>
          {item.label}
          {item.extra}
        </span>
      </Link>
    )
  }
  return (
    <div className="border-b border-border">
      <nav ref={row} aria-label={label} className="-mb-px flex gap-1 overflow-x-auto">
        {items.map(link)}
        {children}
        {tail.map(link)}
      </nav>
    </div>
  )
}
