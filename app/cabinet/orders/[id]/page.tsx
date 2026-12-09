import { OrderCard } from "@/components/orders/order-card"

export default async function CabinetOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <OrderCard key={id} id={id} />
}
