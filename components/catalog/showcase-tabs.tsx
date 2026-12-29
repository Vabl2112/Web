"use client"

import { type ReactNode, useEffect, useRef, useState } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export interface ShowcaseTab {
  id: string
  label: string
  content: ReactNode
}

/** The id of the tab named by the address (`#calculator`), if the showcase has such a tab. */
function tabOfAddress(ids: string[]): string | null {
  const id = decodeURIComponent(window.location.hash.slice(1))
  return ids.includes(id) ? id : null
}

/**
 * The sections of a showcase as tabs with an underline; a section that has nothing to show is not passed in at all. The address names the
 * chosen tab (`/creators/{id}#calculator`): a link to it opens the tab and scrolls to it, from this page or from another one. The tabs
 * stay in one row and move sideways when a phone is too narrow for them, as the tabs of a channel; the chosen one is kept in sight.
 */
export function ShowcaseTabs({ tabs }: { tabs: ShowcaseTab[] }) {
  const [chosen, setChosen] = useState(tabs[0]?.id ?? "")
  const root = useRef<HTMLDivElement>(null)
  const ids = tabs.map((tab) => tab.id).join(" ")
  // The page is read again after a change and the set of sections may be another one: a chosen section that is gone gives way to the first.
  const current = tabs.some((tab) => tab.id === chosen) ? chosen : (tabs[0]?.id ?? "")

  useEffect(() => {
    const open = () => {
      const id = tabOfAddress(ids.split(" "))
      if (id === null) return
      setChosen(id)
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      root.current?.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" })
    }
    open()
    window.addEventListener("hashchange", open)
    return () => window.removeEventListener("hashchange", open)
  }, [ids])

  // In a row that moves sideways the chosen tab may be out of sight (opened by the address): the row moves to it, not the page.
  useEffect(() => {
    const list = root.current?.querySelector<HTMLElement>("[role=tablist]")
    const active = list?.querySelector<HTMLElement>("[data-state=active]")
    if (!list || !active) return
    const row = list.getBoundingClientRect()
    const tab = active.getBoundingClientRect()
    if (tab.left < row.left) list.scrollLeft -= row.left - tab.left
    else if (tab.right > row.right) list.scrollLeft += tab.right - row.right
  }, [current])

  const choose = (id: string) => {
    setChosen(id)
    // The address follows the choice without a new entry in the history, so a link to another tab (or to this one again) still opens it.
    window.history.replaceState(window.history.state, "", `#${id}`)
  }

  if (tabs.length === 0) return null
  return (
    <Tabs ref={root} value={current} onValueChange={choose} className="w-full scroll-mt-6">
      <TabsList className="flex h-auto w-full flex-nowrap justify-start gap-1 overflow-x-auto bg-transparent p-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map((tab) => (
          <TabsTrigger
            key={tab.id}
            value={tab.id}
            className="flex-none rounded-none border-0 border-b-2 border-transparent px-3 py-2.5 text-sm font-medium focus-visible:ring-inset sm:px-4 data-[state=active]:border-foreground data-[state=active]:bg-transparent data-[state=active]:shadow-none dark:data-[state=active]:border-foreground dark:data-[state=active]:bg-transparent"
          >
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
      <div className="mt-1 h-px w-full bg-border" />
      {tabs.map((tab) => (
        // Every section is in the HTML, for the search engines and for the search of the browser; a style hides the closed ones.
        <TabsContent key={tab.id} value={tab.id} forceMount className="mt-6 data-[state=inactive]:hidden">
          <h2 className="sr-only">{tab.label}</h2>
          {tab.content}
        </TabsContent>
      ))}
    </Tabs>
  )
}
