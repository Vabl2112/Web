"use client"

import Link from "@/components/link"
import { Calculator } from "lucide-react"
import { PauseNote } from "@/components/catalog/pause-note"
import { ComplaintButton } from "@/components/complaint-button"
import { WriteButton } from "@/components/messaging/write-button"
import { OrderButton, type OrderedListing } from "@/components/orders/order-form"
import { Button } from "@/components/ui/button"
import { useIsWide } from "@/hooks/use-mobile"
import { useFeatures } from "@/lib/features"
import { cn } from "@/lib/utils"

interface MainActionsProps {
  creatorId: string
  listing: OrderedListing
  /** The master takes no orders until this day (ADR 0065). */
  pausedUntil?: string
}

/**
 * «Заказать» is the main button while orders are on, «Написать» beside it; with orders off, or while the master is on a pause, «Написать»
 * is the main one.
 */
function MainActions({ creatorId, listing, pausedUntil }: MainActionsProps) {
  const { orders } = useFeatures()
  const takesOrders = orders && !pausedUntil
  return (
    <>
      {takesOrders ? <OrderButton creatorId={creatorId} listing={listing} /> : null}
      <WriteButton creatorId={creatorId} listing={listing} variant={takesOrders ? "outline" : "default"} />
    </>
  )
}

interface ListingActionsProps extends MainActionsProps {
  /** The showcase has a calculator: the way to it stands beside the buttons. */
  calculator: boolean
}

/**
 * What a buyer does with a listing: to order and to write, then the calculator of the showcase, if it has one, and the complaint. On a
 * narrow screen the first two are in `ListingBar`: they are drawn in one of the two places only, for each holds the window it opens.
 */
export function ListingActions({ creatorId, listing, pausedUntil, calculator }: ListingActionsProps) {
  const wide = useIsWide()
  return (
    <div className="flex flex-wrap items-center gap-2">
      {pausedUntil ? <PauseNote until={pausedUntil} className="w-full" /> : null}
      <div className="flex min-h-9 gap-2 max-lg:hidden">{wide ? <MainActions creatorId={creatorId} listing={listing} pausedUntil={pausedUntil} /> : null}</div>
      {calculator ? (
        <Button asChild variant="outline" className="gap-2">
          <Link href={`/creators/${creatorId}#calculator`}>
            <Calculator aria-hidden className="size-4" />
            Рассчитать стоимость
          </Link>
        </Button>
      ) : null}
      <ComplaintButton targetKind="LISTING" targetId={listing.id} className="lg:ml-auto" />
    </div>
  )
}

/**
 * The price and the two buttons at the bottom of a narrow screen, seen from the first photo to the end of the page (ADR 0061). It is the
 * last thing of the content and sticks to the bottom of the window, so it never covers the footer.
 */
export function ListingBar({ creatorId, listing, pausedUntil, price }: MainActionsProps & { price: string }) {
  const wide = useIsWide()
  return (
    <div
      data-testid="listing-bar"
      data-bottom-bar
      className="sticky bottom-0 z-30 -mx-4 -mb-6 flex items-center gap-2 border-t border-border bg-background/95 px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur sm:-mb-8 lg:hidden"
    >
      {/* The words «По договорённости» are wider than a price and get a smaller size. The narrowest phones have no room for them beside the
          buttons, and they stand under the title anyway; a long price gets smaller there (ADR 0079). */}
      <p className={cn("min-w-0 flex-1 leading-tight font-bold", !/\d/.test(price) ? "text-sm max-[359px]:sr-only" : price.length > 8 && "max-[359px]:text-xs")}>{price}</p>
      {/* «Заказать» stands at the edge, where the thumb is; in the order of the page it comes first all the same. */}
      <div className="ml-auto flex min-h-11 shrink-0 flex-row-reverse items-center gap-2 [&>*]:h-11">
        {wide ? null : <MainActions creatorId={creatorId} listing={listing} pausedUntil={pausedUntil} />}
      </div>
    </div>
  )
}
