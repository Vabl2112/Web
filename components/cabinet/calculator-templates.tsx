import { useEffect, useRef } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { OfferedTemplate } from "@/lib/calculator-templates"

interface TemplatePickerProps {
  templates: OfferedTemplate[]
  /** The person came here by a button of this page, so the focus follows them. */
  focusFirst: boolean
  onPick(template: OfferedTemplate): void
  /** Back to the draft that is there; without it (there is none yet) this is the first step. */
  onCancel?: () => void
}

/** The templates of the calculator (ADR 0048): a click puts one into the editor, where everything of it can be changed. */
export function TemplatePicker({ templates, focusFirst, onPick, onCancel }: TemplatePickerProps) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (focusFirst) heading.current?.focus()
  }, [focusFirst])
  return (
    <section aria-labelledby="calculator-templates" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id="calculator-templates" ref={heading} tabIndex={-1} className="scroll-mt-24 text-lg font-semibold outline-none">
            {onCancel ? "Другой шаблон" : "С чего начать"}
          </h3>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Вопросы и расчёт в шаблоне готовы, останется поставить свои цены. Поменять можно всё.
          </p>
        </div>
        {onCancel ? (
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            Отмена
          </Button>
        ) : null}
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {templates.map((template) => (
          <li key={template.key}>
            <button
              type="button"
              onClick={() => onPick(template)}
              className="flex h-full w-full flex-col items-start gap-1 rounded-xl border border-border bg-card p-4 text-left transition-colors outline-none hover:border-foreground/40 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <span className="flex flex-wrap items-center gap-2 font-medium">
                {template.name}
                {template.own ? <Badge variant="secondary">Ваша категория</Badge> : null}
              </span>
              <span className="text-sm text-muted-foreground">{template.about}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
