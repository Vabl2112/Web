"use client"

import { LoadFailure } from "@/components/load-failure"
import { useCategoryList } from "@/lib/cabinet-hooks"

/** In place of a form that needs the list of categories while the list is not here: it is on its way, or it failed and can be asked again. */
export function CategoriesPending() {
  const { error, retry } = useCategoryList()
  if (error) return <LoadFailure message="Не получилось загрузить список категорий. Проверьте интернет и попробуйте ещё раз." onRetry={retry} />
  return <p className="text-sm text-muted-foreground">Загружаем…</p>
}
