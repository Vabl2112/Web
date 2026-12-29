import { Hammer, type LucideIcon, Package, Sparkles } from "lucide-react"
import type { ListingType } from "@/lib/catalog"
import { cn } from "@/lib/utils"

const TYPE_ICONS: Record<ListingType, LucideIcon> = { SERVICE: Sparkles, READY_PRODUCT: Package, MADE_TO_ORDER: Hammer }

/** What stands in place of the photo of a listing that has none: the sign of its type, so that the place does not look like a picture that has not come. */
export function NoPhoto({ type, className, iconClassName = "size-10" }: { type: ListingType; className?: string; iconClassName?: string }) {
  const Icon = TYPE_ICONS[type]
  return (
    <span aria-hidden className={cn("flex items-center justify-center bg-muted", className)}>
      <Icon className={cn("text-muted-foreground/50", iconClassName)} />
    </span>
  )
}
