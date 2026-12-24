"use client"

import { useEffect } from "react"
import { Button } from "@/components/ui/button"
import { reportFromBrowser } from "@/lib/client-errors"
import "./globals.css"

/**
 * The last page: what is shown when the frame of every page (the root layout) has failed, so it brings its own. The way back is a link to
 * the same address and not a handler: it works whatever became of the scripts.
 */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    if (!error.digest) reportFromBrowser("RENDER", error)
  }, [error])
  return (
    <html lang="ru">
      <body className="font-sans antialiased">
        <title>Ошибка — EGG</title>
        <main className="mx-auto flex min-h-screen max-w-md flex-col items-start justify-center gap-4 px-4">
          <h1 className="text-2xl font-bold">Не удалось загрузить страницу</h1>
          <p className="text-muted-foreground">Что-то пошло не так. Попробуйте ещё раз через минуту.</p>
          <Button asChild>
            <a href="">Попробовать снова</a>
          </Button>
        </main>
      </body>
    </html>
  )
}
