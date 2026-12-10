import { SearchReportView } from "@/components/admin/search-report"

export default function SearchReportPage() {
  return (
    <>
      <h1 className="text-3xl font-bold">Поиск</h1>
      <p className="text-muted-foreground">Что искали на сайте за месяц и что не нашли. Запросы без людей, в нижнем регистре.</p>
      <SearchReportView />
    </>
  )
}
