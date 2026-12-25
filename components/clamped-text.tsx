"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

/**
 * A text of a person that a phone shows as three lines with a button to read the rest, so that what stands below stays near. A wider screen
 * shows the whole text. The button is there only when something is cut.
 */
export function ClampedText({ text, className }: { text: string; className?: string }) {
  const box = useRef<HTMLParagraphElement>(null)
  const [cut, setCut] = useState(false)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const element = box.current
    if (element === null || open) return
    const observer = new ResizeObserver(() => setCut(element.scrollHeight > element.clientHeight + 1))
    observer.observe(element)
    return () => observer.disconnect()
  }, [open, text])
  return (
    <div>
      <p ref={box} className={cn(className, !open && "max-sm:line-clamp-3")}>
        {text}
      </p>
      {cut || open ? (
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="touch-area py-1 text-sm font-medium underline underline-offset-4 sm:hidden">
          {open ? "Свернуть" : "Читать полностью"}
        </button>
      ) : null}
    </div>
  )
}
