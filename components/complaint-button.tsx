"use client"

import { type ComponentProps, useState } from "react"
import Link from "@/components/link"
import { usePathname } from "next/navigation"
import { Flag } from "lucide-react"
import { FormAlert } from "@/components/auth/form-alert"
import { LimitedTextarea } from "@/components/limited-textarea"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { useDraft } from "@/hooks/use-draft"
import { api } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
import { expectOk } from "@/lib/api/hooks"
import { useSession } from "@/lib/auth/session"
import {
  COMPLAINT_REASONS,
  MAX_COMPLAINT_TEXT,
  REASON_LABELS,
  type ComplaintReason,
  type ComplaintTargetKind,
  complaintBody,
  complaintProblem,
} from "@/lib/complaints"
import { cn } from "@/lib/utils"

const DESCRIPTIONS: Record<ComplaintTargetKind, string> = {
  CREATOR: "Что не так с этой витриной?",
  LISTING: "Что не так с этой позицией?",
  POST: "Что не так с этим постом?",
  CONVERSATION: "Что не так в этой переписке? Администраторы увидят ваши заказы друг у друга, но не сообщения: опишите, что случилось.",
  TENDER: "Что не так с этой заявкой?",
  FEEDBACK: "Что не так с этим отзывом?",
}

const BLANK = { reason: null as ComplaintReason | null, text: "" }

function ComplaintForm({ targetKind, targetId, onDone }: { targetKind: ComplaintTargetKind; targetId: string; onDone(): void }) {
  const [{ reason, text }, setForm, draft] = useDraft(`complaint:${targetKind}:${targetId}`, BLANK)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [wrong, setWrong] = useState<"reason" | "text" | null>(null)
  const [sent, setSent] = useState(false)

  if (sent) {
    return (
      <div className="flex flex-col gap-4">
        <FormAlert tone="info" message="Спасибо, жалоба отправлена. Администраторы её рассмотрят." />
        <div className="flex justify-end">
          <Button type="button" onClick={onDone}>
            Закрыть
          </Button>
        </div>
      </div>
    )
  }

  const send = async () => {
    const problem = complaintProblem(reason, text)
    setWrong(problem === null ? null : reason === null ? "reason" : "text")
    if (problem || reason === null) return setFailure(problem)
    setBusy(true)
    setFailure(null)
    try {
      await expectOk(api.POST("/v1/complaints", { body: complaintBody(targetKind, targetId, reason, text) }))
      draft.clear()
      setSent(true)
    } catch (error) {
      setFailure(errorTextOf(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        void send()
      }}
    >
      {failure ? <FormAlert id="complaint-failure" message={failure} /> : null}
      <RadioGroup
        value={reason ?? ""}
        onValueChange={(next) => {
          setForm((form) => ({ ...form, reason: next as ComplaintReason }))
          setWrong(null)
        }}
        aria-label="Причина жалобы"
        aria-invalid={wrong === "reason" || undefined}
        aria-describedby={wrong === "reason" ? "complaint-failure" : undefined}
      >
        {COMPLAINT_REASONS.map((option) => (
          <div key={option} className="flex items-center gap-2">
            <RadioGroupItem value={option} id={`complaint-${option}`} />
            <Label htmlFor={`complaint-${option}`} className="cursor-pointer font-normal">
              {REASON_LABELS[option]}
            </Label>
          </div>
        ))}
      </RadioGroup>
      <Label htmlFor="complaint-text">{reason === "OTHER" ? "Подробности" : "Подробности (необязательно)"}</Label>
      <LimitedTextarea
        id="complaint-text"
        aria-invalid={wrong === "text" || undefined}
        aria-describedby={wrong === "text" ? "complaint-failure" : undefined}
        value={text}
        rows={4}
        limit={MAX_COMPLAINT_TEXT}
        onChange={(event) => {
          setForm((form) => ({ ...form, text: event.target.value }))
          setWrong(null)
        }}
      />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Отмена
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Отправляем…" : "Отправить жалобу"}
        </Button>
      </div>
    </form>
  )
}

interface ComplaintButtonProps {
  targetKind: ComplaintTargetKind
  targetId: string
  /** Only the flag, for a tight place (a post, the head of a chat), everywhere or on a phone; the name stays for screen readers. */
  iconOnly?: boolean | "phone"
  className?: string
  variant?: ComponentProps<typeof Button>["variant"]
}

/**
 * "Пожаловаться" (ADR 0028) on a showcase, a listing, a post and in a conversation. A guest is sent to the login page and comes back to
 * this page; a signed-in person picks a reason in a dialog. Whether the address is confirmed and the target is not one's own is the API's
 * answer, shown in the dialog.
 */
export function ComplaintButton({ targetKind, targetId, iconOnly = false, className, variant = "ghost" }: ComplaintButtonProps) {
  const { account, isLoading } = useSession()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)

  if (isLoading) return null

  const content = (
    <>
      <Flag aria-hidden className="size-4" />
      <span className={iconOnly === "phone" ? "max-sm:sr-only" : iconOnly ? "sr-only" : undefined}>Пожаловаться</span>
    </>
  )
  const size = iconOnly === true ? "icon" : "sm"
  const classes = cn("text-muted-foreground", iconOnly !== true && "w-fit gap-2", iconOnly === "phone" && "max-sm:size-11 max-sm:p-0", className)

  if (account === null) {
    return (
      <Button asChild variant={variant} size={size} className={classes} title="Пожаловаться">
        <Link href={`/login?returnTo=${encodeURIComponent(targetKind === "FEEDBACK" ? `${pathname}#feedback` : pathname)}`}>{content}</Link>
      </Button>
    )
  }

  return (
    <>
      <Button type="button" variant={variant} size={size} className={classes} title="Пожаловаться" onClick={() => setOpen(true)}>
        {content}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Пожаловаться</DialogTitle>
            <DialogDescription>{DESCRIPTIONS[targetKind]}</DialogDescription>
          </DialogHeader>
          {open ? <ComplaintForm targetKind={targetKind} targetId={targetId} onDone={() => setOpen(false)} /> : null}
        </DialogContent>
      </Dialog>
    </>
  )
}
