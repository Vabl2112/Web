import { ComplaintQueue } from "@/components/admin/complaint-queue"
import { parseComplaintState } from "@/lib/complaints"
import { firstOf, type SearchParams } from "@/lib/search-params"

export default async function ComplaintsPage({ searchParams }: { searchParams: SearchParams }) {
  const state = parseComplaintState(firstOf((await searchParams).state))
  return (
    <>
      <h1 className="text-3xl font-bold">Жалобы</h1>
      <ComplaintQueue key={state} state={state} />
    </>
  )
}
