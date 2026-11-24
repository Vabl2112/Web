import { CategoryFeaturesAdmin } from "@/components/admin/category-features"

export default function CategoriesPage() {
  return (
    <>
      <h1 className="text-3xl font-bold">Характеристики категорий</h1>
      <p className="text-muted-foreground">
        По ним мастера описывают позиции, а покупатели фильтруют «Услуги и товары». Удалять нельзя: архив убирает характеристику или вариант из
        выбора и фильтров, но у позиций, где они уже стоят, они остаются.
      </p>
      <CategoryFeaturesAdmin />
    </>
  )
}
