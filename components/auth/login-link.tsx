"use client"

import Link from "@/components/link"
import { returnToOf, withReturnTo } from "@/lib/api/client"

/** The way to the login page and back to the page where it is drawn; only for what appears after a call, as it reads the window. */
export function LoginLink() {
  if (typeof window === "undefined") return null
  return (
    <Link href={withReturnTo("/login", returnToOf(window.location.pathname, window.location.search))} className="font-medium underline underline-offset-4">
      Войти
    </Link>
  )
}
