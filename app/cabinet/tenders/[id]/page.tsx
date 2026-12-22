import { TenderCard } from "@/components/tenders/tender-card"

export default async function CabinetTenderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <TenderCard key={id} id={id} />
}
