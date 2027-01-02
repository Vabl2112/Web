"use client"

import { startTransition, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { useSiteBack } from "@/hooks/use-site-back"
import { reportFromBrowser } from "@/lib/client-errors"
import { awaitSite } from "@/lib/site-back"

/**
 * What a page shows when reading its data failed (the backend is down or busy): the same words for everybody, and a way to try again.
 * The data of these pages is read on the server, so trying again must read it again (`refresh`) and not only draw the same error anew.
 * After a failure of the server the page also tries by itself, once the site answers (ADR 0089).
 */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset(): void }) {
  const router = useRouter()
  useEffect(() => {
    // An error with a digest happened on the web server, which has told of it already (instrumentation.ts).
    if (error.digest) void awaitSite()
    else reportFromBrowser("RENDER", error)
  }, [error])
  const tryAgain = () =>
    startTransition(() => {
      router.refresh()
      reset()
    })
  useSiteBack(tryAgain)
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-start justify-center gap-4 px-4">
      <h1 className="text-2xl font-bold">Не удалось загрузить страницу</h1>
      <p className="text-muted-foreground">
        {error.digest ? "Сайт не смог её открыть. Как только получится, она откроется сама." : "Что-то пошло не так. Попробуйте ещё раз через минуту."}
      </p>
      <Button onClick={tryAgain}>Попробовать снова</Button>
    </main>
  )
}
