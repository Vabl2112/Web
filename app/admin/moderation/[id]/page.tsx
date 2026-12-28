import Link from "@/components/link"
import { ModerationReview } from "@/components/admin/moderation-review"
import { knownQueue, parseQueueState, queueHref } from "@/lib/moderation"
import { firstOf, type SearchParams } from "@/lib/search-params"

export default async function ModerationReviewPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParams }) {
  const { id } = await params
  const state = firstOf((await searchParams).state)
  return (
    <>
      <Link href={queueHref(parseQueueState(state))} className="touch-area w-fit text-sm text-muted-foreground underline underline-offset-4">
        ← К очередям
      </Link>
      <ModerationReview key={id} creatorId={id} queue={knownQueue(state)} />
    </>
  )
}
