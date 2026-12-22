import { SwitchesList } from "@/components/admin/switches-list"

export default function SwitchesPage() {
  return (
    <>
      <h1 className="text-3xl font-bold">Функции</h1>
      <p className="text-muted-foreground">Включайте и выключайте части сайта. Изменение действует сразу и для всех, данные при выключении не пропадают.</p>
      <SwitchesList />
    </>
  )
}
