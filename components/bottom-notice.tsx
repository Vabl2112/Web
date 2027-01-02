import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"

/** A message over the bottom of any page that stays until the person acts: the text and the buttons beside it. */
export function BottomNotice({ text, children }: { text: string; children: ReactNode }) {
  return (
    <div role="alert" className="fixed inset-x-0 bottom-0 z-[100] border-t border-border bg-background p-4 shadow-lg">
      <div className="mx-auto flex max-w-3xl flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm">{text}</p>
        {children}
      </div>
    </div>
  )
}

interface PartNotLoadedProps {
  what: string
  /** The address of this page with the part open, for a part that has one: after the reload the person does not look for the button again. */
  reopen?: string
}

/** The code of a part of the page did not come: the site has a new version and the old files are gone, or there was no network. */
export function PartNotLoaded({ what, reopen }: PartNotLoadedProps) {
  return (
    <BottomNotice text={`${what} Возможно, вышла новая версия сайта или пропал интернет. Обновите страницу.`}>
      <Button onClick={() => (reopen ? window.location.replace(reopen) : window.location.reload())}>Обновить страницу</Button>
    </BottomNotice>
  )
}
