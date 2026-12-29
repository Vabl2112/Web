import { LoginLink } from "@/components/auth/login-link"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { LOGIN_NEEDED } from "@/lib/api/errors"

interface FormAlertProps {
  message: string
  /** For the field that the message is about (`aria-describedby`). */
  id?: string
  /** `error` for a failure of the form, `info` for a result that is not one. */
  tone?: "error" | "info"
}

export function FormAlert({ message, id, tone = "error" }: FormAlertProps) {
  return (
    <Alert id={id} variant={tone === "error" ? "destructive" : "default"} role={tone === "error" ? "alert" : "status"}>
      <AlertDescription>
        {message} {message === LOGIN_NEEDED ? <LoginLink /> : null}
      </AlertDescription>
    </Alert>
  )
}
