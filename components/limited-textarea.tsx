"use client"

import { type ComponentProps, useId } from "react"
import { Textarea } from "@/components/ui/textarea"
import { lengthNote } from "@/lib/length"
import { cn } from "@/lib/utils"

interface LimitedTextareaProps extends Omit<ComponentProps<"textarea">, "maxLength" | "value"> {
  value: string
  /** The most characters the API takes. */
  limit: number
}

/**
 * A field of a long text with a limit. `maxLength` of the browser cuts the end of a long paste without a word; here the whole text stays,
 * and a line under it says how much is left or how much is too many. The form checks the length before it sends.
 */
export function LimitedTextarea({ value, limit, className, ...props }: LimitedTextareaProps) {
  const id = useId()
  const note = lengthNote(value.length, limit)
  const over = value.length > limit
  const described = [props["aria-describedby"], note ? id : undefined].filter(Boolean).join(" ")
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Textarea
        {...props}
        value={value}
        className={className}
        aria-invalid={over || props["aria-invalid"] || undefined}
        aria-describedby={described === "" ? undefined : described}
      />
      {note ? (
        <p id={id} role="status" className={cn("text-xs", over ? "text-destructive" : "text-muted-foreground")}>
          {note}
        </p>
      ) : null}
    </div>
  )
}
