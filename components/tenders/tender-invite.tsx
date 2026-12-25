"use client"

import Link from "@/components/link"
import { Button } from "@/components/ui/button"
import { withReturnTo } from "@/lib/api/client"
import { useSession } from "@/lib/auth/session"
import { useFeatures } from "@/lib/features"
import { TENDERS_PATH } from "@/lib/tenders"

/** Under a list of the catalog while the board is on (ADR 0047): who has not found a master can let the masters answer. */
export function TenderInvite() {
  const { tenders } = useFeatures()
  const { account } = useSession()
  if (!tenders) return null
  const form = `${TENDERS_PATH}/new`
  return (
    <aside aria-label="Биржа" className="mt-8 flex flex-col gap-4 rounded-2xl border border-border p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-col gap-1">
        <p className="font-semibold">Не нашли подходящего мастера?</p>
        <p className="text-sm text-muted-foreground">Опишите, что вам нужно: мастера сами предложат цену и срок, а вы выберете.</p>
      </div>
      {/* A guest goes to the login page by its own address: a link to the form is prefetched as a redirect to that page, and Next would
          follow the remembered redirect after the login too. */}
      <Button asChild variant="outline" className="shrink-0">
        <Link href={account === null ? withReturnTo("/login", form) : form}>Разместить заявку</Link>
      </Button>
    </aside>
  )
}
