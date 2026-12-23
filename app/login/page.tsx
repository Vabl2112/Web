import type { Metadata } from "next"
import { AuthSplitShell } from "@/components/auth/auth-split-shell"
import { LoginForm } from "@/components/auth/login-form"
import { returnToOf } from "@/lib/api/client"
import { firstOf, type SearchParams } from "@/lib/search-params"

// Nothing to look for here: a search leads to the pages of the masters instead (ADR 0051).
export const metadata: Metadata = { title: "Вход — EGG", robots: { index: false, follow: true } }

/**
 * What the dark side of the page says. The first web had three numbers and a review of a buyer there, both made up; these are what the
 * platform really does, with the messages switched off by an administrator (ADR 0045) as well.
 */
const POINTS = [
  { title: "Без посредников", text: "О работе, сроках и цене договариваетесь с мастером напрямую" },
  { title: "Ваша витрина", text: "Работы, услуги и товары в одном месте — когда будете готовы показать свои" },
  { title: "Честные отзывы", text: "Отзыв оставляет только тот, кто уже имел дело с мастером" },
]

export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const returnTo = returnToOf(firstOf((await searchParams).returnTo) ?? "")
  return (
    <AuthSplitShell
      panelSide="right"
      pitch="Платформа для творчества"
      pitchText="Художники, керамисты, ювелиры, фотографы и другие мастера — в одном месте"
      points={POINTS}
      title="Добро пожаловать"
      description="Войдите в свой аккаунт, чтобы продолжить"
    >
      <LoginForm returnTo={returnTo} />
    </AuthSplitShell>
  )
}
