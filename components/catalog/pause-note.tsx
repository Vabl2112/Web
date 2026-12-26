import { CalendarOff } from "lucide-react"
import { pauseText } from "@/lib/order-pause"
import { cn } from "@/lib/utils"

/** «Не принимает заказы до 15 января» (ADR 0065): the showcase stays in the catalog, and a buyer knows before writing. */
export function PauseNote({ until, className }: { until: string; className?: string }) {
  return (
    <p className={cn("flex items-start gap-1.5 text-sm font-medium text-amber-800 dark:text-amber-400", className)}>
      <CalendarOff aria-hidden className="mt-0.5 size-4 shrink-0" />
      {pauseText(until)}
    </p>
  )
}
