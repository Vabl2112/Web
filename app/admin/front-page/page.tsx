import { FrontPageForm } from "@/components/admin/front-page-form"

export default function FrontPageEditorPage() {
  return (
    <>
      <h1 className="text-3xl font-bold">Главная</h1>
      <p className="text-muted-foreground">Главную страницу видят гости. Вошедшие покупатели видят ленту, а мастера — свою витрину.</p>
      <FrontPageForm />
    </>
  )
}
