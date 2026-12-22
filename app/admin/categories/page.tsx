import { CategoryTree } from "@/components/admin/category-tree"

export default function CategoriesPage() {
  return (
    <>
      <h1 className="text-3xl font-bold">Категории</h1>
      <p className="text-muted-foreground">
        Категории мастера выбирают для витрины, позиций и работ, а покупатели по ним ищут. Удалять нельзя: скрытая категория и характеристика в
        архиве пропадают из выбора и фильтров, но там, где они уже стоят, остаются.
      </p>
      <CategoryTree />
    </>
  )
}
