"use client"

import Link from "next/link"
import { Calculator } from "lucide-react"
import { ComplaintButton } from "@/components/complaint-button"
import { WriteButton } from "@/components/messaging/write-button"
import { OrderButton } from "@/components/orders/order-form"
import { Button } from "@/components/ui/button"
import { useFeatures } from "@/lib/features"

interface ListingActionsProps {
  creatorId: string
  listing: { id: string; title: string }
  /** The showcase has a calculator: the way to it stands beside the buttons. */
  calculator: boolean
}

/**
 * What a buyer does with a listing: «Заказать» is the main button while orders are on, «Написать» beside it; with orders off «Написать»
 * is the main one. Then the calculator of the showcase, if it has one, and the complaint.
 */
export function ListingActions({ creatorId, listing, calculator }: ListingActionsProps) {
  const { orders } = useFeatures()
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
      <OrderButton creatorId={creatorId} listing={listing} className="w-full sm:w-fit" />
      <WriteButton creatorId={creatorId} listing={listing} variant={orders ? "outline" : "default"} className="w-full sm:w-fit" />
      {calculator ? (
        <Button asChild variant="outline" className="w-full gap-2 sm:w-fit">
          <Link href={`/creators/${creatorId}#calculator`}>
            <Calculator aria-hidden className="size-4" />
            Рассчитать стоимость
          </Link>
        </Button>
      ) : null}
      <ComplaintButton targetKind="LISTING" targetId={listing.id} className="self-center sm:ml-auto" />
    </div>
  )
}
