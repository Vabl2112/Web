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
 * chosen tab (`/creators/{id}#calculator`): a link to it opens the tab and scrolls to it, from this page or from another one.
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
      root.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    }
    open()
    window.addEventListener("hashchange", open)
    return () => window.removeEventListener("hashchange", open)
  }, [ids])

  const choose = (id: string) => {
    setChosen(id)
    // The address follows the choice without a new entry in the history, so a link to another tab (or to this one again) still opens it.
    window.history.replaceState(window.history.state, "", `#${id}`)
  }

  if (tabs.length === 0) return null
  return (
    <Tabs ref={root} value={current} onValueChange={choose} className="w-full scroll-mt-24">
      <TabsList className="flex h-auto flex-wrap justify-start gap-1 bg-transparent p-0">
        {tabs.map((tab) => (
          <TabsTrigger
            key={tab.id}
            value={tab.id}
            className="rounded-none border-b-2 border-transparent px-4 py-2 text-sm font-medium data-[state=active]:border-foreground data-[state=active]:bg-transparent data-[state=active]:shadow-none"
          >
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
      <div className="mt-1 h-px w-full bg-border" />
      {tabs.map((tab) => (
        <TabsContent key={tab.id} value={tab.id} className="mt-6">
          {tab.content}
        </TabsContent>
      ))}
    </Tabs>
  )
}
