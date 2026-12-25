import type { Metadata } from "next"
import Link from "@/components/link"
import { AuthSplitShell } from "@/components/auth/auth-split-shell"
import { RegisterForm } from "@/components/auth/register-form"
import { returnToOf, withReturnTo } from "@/lib/api/client"
import { firstOf, type SearchParams } from "@/lib/search-params"

// Nothing to look for here: a search leads to the pages of the masters instead (ADR 0051).
export const metadata: Metadata = { title: "Регистрация — EGG", robots: { index: false, follow: true } }

/** What the dark side of the page promises; the first prototype also promised favourites, which the platform does not have. */
const POINTS = [
  { title: "Уникальные работы", text: "Картины, керамика, украшения, мебель и многое другое" },
  { title: "Без посредников", text: "О работе, сроках и цене договариваетесь с мастером напрямую" },
  { title: "Своя витрина", text: "Покажите свои работы, услуги и товары, когда будете готовы" },
]

export default async function RegisterPage({ searchParams }: { searchParams: SearchParams }) {
  const returnTo = returnToOf(firstOf((await searchParams).returnTo) ?? "")
  return (
    <AuthSplitShell
      pitch="Присоединяйтесь к нам"
      pitchText="Создайте аккаунт и откройте для себя мир творческих людей и уникальных работ"
      points={POINTS}
      title="Создать аккаунт"
      description="Аккаунт нужен, чтобы подписываться на мастеров и договариваться с ними. Создать свою витрину можно потом."
      aside={
        <>
          Уже есть аккаунт?{" "}
          <Link href={withReturnTo("/login", returnTo)} className="font-medium text-foreground underline-offset-4 hover:underline">
            Войти
          </Link>
        </>
      }
    >
      <RegisterForm returnTo={returnTo} />
    </AuthSplitShell>
  )
}
