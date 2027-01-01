"use client"

import { useState } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { withReturnTo } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
import { useSession } from "@/lib/auth/session"

interface NotForYouProps {
  message: string
  /** The address the person wanted; the login of the other account leads back to it. */
  path: string
}

/**
 * There is nothing here for this account. The API says the same of what is gone and of what belongs to others, and the likeliest way to the
 * second is a letter to another account of the same person, one for buying and one for the showcase: so it says who is signed in, and how
 * to become the other one (ADR 0085).
 */
export function NotForYou({ message, path }: NotForYouProps) {
  const { account, signOut } = useSession()
  const [leaving, setLeaving] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const leave = async () => {
    setLeaving(true)
    setFailure(null)
    try {
      await signOut(withReturnTo("/login", path))
    } catch (error) {
      setFailure(errorTextOf(error))
      setLeaving(false)
    }
  }
  return (
    <Alert role="alert">
      <AlertDescription className="gap-3">
        <p className="font-medium text-foreground">{message}</p>
        {account ? (
          <>
            <p className="wrap-anywhere">Если вы открыли ссылку из письма, проверьте аккаунт: сейчас вы вошли как {account.email}.</p>
            <Button type="button" variant="outline" size="sm" className="text-foreground pointer-coarse:h-11" disabled={leaving} onClick={leave}>
              Войти в другой аккаунт
            </Button>
          </>
        ) : null}
        {failure ? <p className="text-destructive">{failure}</p> : null}
      </AlertDescription>
    </Alert>
  )
}
