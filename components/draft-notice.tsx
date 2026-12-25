"use client"

import { Button } from "@/components/ui/button"

/** Says that the form began with what was typed before and not sent, and lets the person start anew. */
export function DraftNotice({ shown, onDrop }: { shown: boolean; onDrop(): void }) {
  if (!shown) return null
  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg bg-muted px-4 py-2 text-sm">
      <span>Мы сохранили то, что вы не успели отправить.</span>
      <Button type="button" variant="link" size="sm" className="h-auto min-h-8 px-0 underline" onClick={onDrop}>
        Начать заново
      </Button>
    </div>
  )
}
