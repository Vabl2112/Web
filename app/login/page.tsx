import type { Metadata } from "next"
import { AuthSplitShell } from "@/components/auth/auth-split-shell"
import { LoginForm } from "@/components/auth/login-form"
import { returnToOf } from "@/lib/api/client"
import { firstOf, type SearchParams } from "@/lib/search-params"

export const metadata: Metadata = { title: "Вход — EGG" }

/**
 * What the dark side of the page says. The first web had three numbers and a review of a buyer there, both made up; these are what the
 * platform really does.
 */
const POINTS = [
  { title: "Переписка с мастерами", text: "Спросите о работе, сроках и цене напрямую, без посредников" },
  { title: "Ваша витрина", text: "Работы, услуги и товары в одном месте — когда будете готовы показать свои" },
  { title: "Честные отзывы", text: "Отзыв оставляет только тот, кто уже переписывался с мастером" },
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
