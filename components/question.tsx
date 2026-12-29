"use client"

import { type ReactNode, useCallback, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

export interface Question {
  title: string
  /** What the step means, above all whether it can be taken back. */
  text: string
  /** The word on the button of the step: what it does, not «Да». */
  yes: string
  /** The step destroys something. */
  danger?: boolean
}

/**
 * Asks before a step that is hard to take back, in a window of the site: the one of the browser has the address of the site for a title,
 * its own buttons and no dark theme (ADR 0079). Gives the function that asks, with the answer as a promise, and the window, which the
 * caller draws. The focus stands on «Отмена», so that Enter pressed by habit does nothing.
 */
export function useQuestion(): [ask: (question: Question) => Promise<boolean>, window: ReactNode] {
  // The words stay after the answer: the window fades out with them.
  const [question, setQuestion] = useState<Question | null>(null)
  const [open, setOpen] = useState(false)
  const answer = useRef<((yes: boolean) => void) | null>(null)

  const ask = useCallback((asked: Question) => {
    setQuestion(asked)
    setOpen(true)
    return new Promise<boolean>((resolve) => {
      answer.current = resolve
    })
  }, [])

  const say = (yes: boolean) => {
    answer.current?.(yes)
    answer.current = null
    setOpen(false)
  }

  const window = question ? (
    <Dialog open={open} onOpenChange={(next) => !next && say(false)}>
      <DialogContent role="alertdialog" showCloseButton={false} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="leading-snug wrap-anywhere">{question.title}</DialogTitle>
          <DialogDescription className="text-balance">{question.text}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" className="max-sm:h-11" onClick={() => say(false)}>
            Отмена
          </Button>
          <Button type="button" variant={question.danger ? "destructive" : "default"} className="max-sm:h-11" onClick={() => say(true)}>
            {question.yes}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ) : null
  return [ask, window]
}
