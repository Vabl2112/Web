import { Info } from "lucide-react"
import { ORDER_HINTS } from "@/lib/orders"
import { cn } from "@/lib/utils"

/** The short tips about buying and selling (ADR 0029), on the form of an order and on its card. */
export function OrderHints({ className }: { className?: string }) {
  return (
    <aside aria-label="Как проходит сделка" className={cn("flex gap-3 rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground", className)}>
      <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
      <ul className="flex flex-col gap-1">
        {ORDER_HINTS.map((hint) => (
          <li key={hint}>{hint}</li>
        ))}
      </ul>
    </aside>
  )
}
