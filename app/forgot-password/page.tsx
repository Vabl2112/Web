import type { Metadata } from "next"
import { AuthShell } from "@/components/auth/auth-shell"
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form"

// Nothing to look for here: a search leads to the pages of the masters instead (ADR 0051).
export const metadata: Metadata = { title: "Восстановление пароля — EGG", robots: { index: false, follow: true } }

export default function ForgotPasswordPage() {
  return (
    <AuthShell title="Восстановление пароля" description="Укажите почту аккаунта, мы пришлём ссылку для нового пароля.">
      <ForgotPasswordForm />
    </AuthShell>
  )
}
