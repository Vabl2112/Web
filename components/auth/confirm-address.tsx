import Link from "@/components/link"
import { FormAlert } from "@/components/auth/form-alert"
import { Button } from "@/components/ui/button"
import { withReturnTo } from "@/lib/api/client"

/** In place of a form that needs a confirmed address: what to do first, and the way there and back to [returnTo]. */
export function ConfirmAddress({ purpose, returnTo }: { purpose: string; returnTo: string }) {
  return (
    <div className="flex max-w-xl flex-col items-start gap-3">
      <FormAlert tone="info" message={`${purpose}, сначала подтвердите адрес почты: код и ссылка в письме, которое мы отправили при регистрации.`} />
      <Button asChild variant="outline">
        <Link href={withReturnTo("/verify-email", returnTo)}>Подтвердить почту</Link>
      </Button>
    </div>
  )
}
