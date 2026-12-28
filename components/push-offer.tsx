"use client"

import { useState } from "react"
import { Bell, X } from "lucide-react"
import Link from "@/components/link"
import { Button } from "@/components/ui/button"
import { usePush } from "@/hooks/use-push"
import { DEVICE_NOTIFICATIONS } from "@/lib/cabinet"
import { cn } from "@/lib/utils"

/**
 * One quiet line where a person waits for somebody else, after their own message or order (ADR 0070 of egg-backend): the browser is asked
 * for the permission only when they want it. Closed once, it never comes back; the switch stays in the settings.
 */
export function PushOffer({ text, className, onNavigate }: { text: string; className?: string; onNavigate?(): void }) {
  const { device, busy, failure, turnOn, closeOffer } = usePush()
  const [done, setDone] = useState(false)
  const line = cn("flex min-h-11 items-center gap-2 rounded-lg bg-muted py-1 pr-1 pl-3 text-sm", className)

  if (done) {
    return (
      <p role="status" className={cn(line, "pr-3")}>
        <Bell aria-hidden className="size-4 shrink-0" />
        Готово, уведомление придёт на это устройство.
      </p>
    )
  }
  if (!device?.mayOffer || (device.state !== "off" && device.state !== "home-screen")) return null
  return (
    <div className="flex flex-col gap-1">
      <section aria-label="Уведомления" className={line}>
        <Bell aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <p className="min-w-0 flex-1">{text}</p>
        {device.state === "off" ? (
          <Button type="button" size="sm" variant="outline" className="pointer-coarse:h-11" disabled={busy} onClick={() => void turnOn().then((state) => setDone(state === "on"))}>
            {busy ? "Включаем…" : "Сообщить"}
          </Button>
        ) : (
          <Button asChild size="sm" variant="outline" className="pointer-coarse:h-11">
            <Link href={DEVICE_NOTIFICATIONS} onClick={onNavigate}>
              Как включить
            </Link>
          </Button>
        )}
        <Button type="button" size="icon" variant="ghost" className="pointer-coarse:size-11" aria-label="Больше не предлагать" onClick={closeOffer}>
          <X className="size-4" />
        </Button>
      </section>
      {failure ? (
        <p role="alert" className="px-3 text-sm text-destructive">
          {failure}
        </p>
      ) : null}
    </div>
  )
}
