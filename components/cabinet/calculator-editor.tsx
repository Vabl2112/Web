"use client"

import { type FormEvent, useEffect, useMemo, useRef, useState } from "react"
import { LayoutTemplate, Plus, Undo2 } from "lucide-react"
import { FormAlert } from "@/components/auth/form-alert"
import { TextField } from "@/components/auth/text-field"
import { type Errors, FormulaField, ParameterEditor, RatesEditor } from "@/components/cabinet/calculator-fields"
import { TemplatePicker } from "@/components/cabinet/calculator-templates"
import { CreatorGate } from "@/components/cabinet/creator-gate"
import { CalculatorView } from "@/components/catalog/calculator-card"
import { DraftNotice } from "@/components/draft-notice"
import { Button } from "@/components/ui/button"
import { WithCode } from "@/components/early-part"
import { LoadFailure } from "@/components/load-failure"
import { useQuestion } from "@/components/question"
import { useKeeping, useKeptDraft } from "@/hooks/use-draft"
import { expectOk, unwrap } from "@/lib/api/answers"
import { api } from "@/lib/api/client"
import { ApiError, errorTextOf, fieldErrorsOf } from "@/lib/api/errors"
import type { components } from "@/lib/api/schema"
import { type Calculator, type CalculatorParameter, formatWhole, initialAnswers, priceOf } from "@/lib/calculator"
import { MAX_PARAMETERS, emptyNumbers, formulaProblem, freeId, inRubles, newChoice, newRate, newSlider, unusedNames } from "@/lib/calculator-draft"
import { type OfferedTemplate, offeredTemplates } from "@/lib/calculator-templates"
import { refreshCabinet, useCategories, useMyCalculator } from "@/lib/cabinet-hooks"
import { quoted } from "@/lib/format"
import { MY_CALCULATOR } from "@/lib/reads"
import { useUnsavedWarning } from "@/lib/unsaved"

type MyCreatorProfile = components["schemas"]["MyCreatorProfile"]

const CHECK_FIELDS = "Проверьте поля, отмеченные красным."

/** The sums of a calculator alone: to see whether those of a template were left as they are. */
const sumsOf = (calculator: Calculator) => JSON.stringify((calculator.rates ?? []).map((rate) => rate.value))

/** The calculator as it is stored now; `undefined` when there is none. */
async function storedNow(): Promise<Calculator | undefined> {
  try {
    return await unwrap(MY_CALCULATOR.load(api))
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return undefined
    throw error
  }
}

interface DraftFormProps {
  initial: Calculator
  /** What the visitors see, as far as this page knows: this calculator or the one before it. */
  published: Calculator | undefined
  /** The sums of the template the draft began with; they are examples, so saving them unchanged asks first. */
  exampleSums: string | null
  /** The form came up by a button of this page, so the focus goes on at the prices: that is what a master has to set. */
  focusFirst: boolean
  onChange(draft: Calculator): void
  onSaved(stored: Calculator): void
  onRemoved(): void
}

/** The form of the calculator. Its parent gives it a new `key` when the draft is replaced as a whole. */
function DraftForm({ initial, published, exampleSums, focusFirst, onChange, onSaved, onRemoved }: DraftFormProps) {
  const [draft, setDraft] = useState(() => inRubles(initial))
  const [errors, setErrors] = useState<Errors>({})
  const [failure, setFailure] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [asking, setAsking] = useState<"remove" | "examples" | null>(null)
  const [ask, question] = useQuestion()
  const [formulaOpen, setFormulaOpen] = useState(!initial.rates?.length)
  /** The place of the question added last, and how many were removed: after a removal the questions fold anew, for their places move. */
  const [added, setAdded] = useState<number | null>(null)
  const [removals, setRemovals] = useState(0)
  const prices = useRef<HTMLHeadingElement>(null)
  const form = useRef<HTMLFormElement>(null)
  const unused = unusedNames(draft)
  const price = priceOf(draft, initialAnswers(draft))
  const full = draft.parameters.length >= MAX_PARAMETERS

  useEffect(() => {
    if (focusFirst) prices.current?.focus()
  }, [focusFirst])
  // The form is long and its button is at the end: a refused save leads to the first field that needs a look.
  useEffect(() => {
    const field = Object.keys(errors).length > 0 ? form.current?.querySelector<HTMLElement>("[aria-invalid=true]") : null
    // A part that the person has folded again would not take the focus.
    field?.closest("details")?.setAttribute("open", "")
    field?.focus()
  }, [errors])

  const edit = (patch: Partial<Calculator>) => {
    const next = { ...draft, ...patch }
    setDraft(next)
    setAsking(null)
    setSaved(false)
    onChange(next)
  }
  const setParameter = (index: number, next: CalculatorParameter) =>
    edit({ parameters: draft.parameters.map((parameter, i) => (i === index ? next : parameter)) })
  const addParameter = (parameter: CalculatorParameter) => {
    setAdded(draft.parameters.length)
    edit({ parameters: [...draft.parameters, parameter] })
  }
  const removeParameter = (index: number) => {
    setAdded(null)
    setRemovals((count) => count + 1)
    setErrors({})
    edit({ parameters: draft.parameters.filter((_, i) => i !== index) })
  }

  const save = async () => {
    setAsking(null)
    setBusy(true)
    setFailure(null)
    setErrors({})
    try {
      // The prices, the questions and the formula belong together, so two versions are not mixed: the master says which one stays (ADR 0084).
      const now = JSON.stringify(await storedNow())
      // The same as here: this save had arrived and only its answer was lost.
      if (now !== JSON.stringify(published) && now !== JSON.stringify(draft)) {
        const text = "Если сохранить то, что открыто здесь, изменения оттуда пропадут. Чтобы увидеть их, обновите страницу."
        if (!(await ask({ title: "Калькулятор изменили в другом окне", text, yes: "Сохранить отсюда", danger: true }))) return
      }
      const stored = await unwrap(api.PUT("/v1/me/calculator", { body: draft }))
      setDraft(stored)
      setSaved(true)
      onSaved(stored)
    } catch (error) {
      if (error instanceof ApiError && error.status === 400) {
        setErrors(fieldErrorsOf(error))
        setFailure(CHECK_FIELDS)
      } else {
        setFailure(errorTextOf(error))
      }
    } finally {
      setBusy(false)
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const empty = emptyNumbers(draft)
    if (Object.keys(empty).length > 0) {
      setErrors(empty)
      setFailure(CHECK_FIELDS)
    } else if (exampleSums !== null && sumsOf(draft) === exampleSums) {
      setAsking("examples")
    } else {
      void save()
    }
  }

  const remove = async () => {
    setBusy(true)
    setFailure(null)
    try {
      await expectOk(api.DELETE("/v1/me/calculator"))
      onRemoved()
    } catch (error) {
      setFailure(errorTextOf(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {question}
      <form ref={form} noValidate className="flex flex-col gap-8" onSubmit={submit}>
        <section aria-labelledby="calculator-prices" className="flex flex-col gap-4">
          <div>
            <h3 id="calculator-prices" ref={prices} tabIndex={-1} className="scroll-mt-6 text-lg font-semibold outline-none">
              Ваши цены
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">Из них складывается стоимость. Посетители видят только итог.</p>
          </div>
          <RatesEditor
            draft={draft}
            errors={errors}
            onChange={(rates) => edit({ rates })}
            onAdd={() => {
              edit({ rates: [...(draft.rates ?? []), newRate(freeId(draft, "price"))] })
              setFormulaOpen(true)
            }}
          />
          <p className="text-sm" aria-live="polite">
            {price === null ? (
              "С такими ценами и формулой стоимость не посчитать."
            ) : (
              <>
                Пока посетитель не поменял ответы, калькулятор покажет <strong>≈ {formatWhole(price, draft.currency)}</strong>.
              </>
            )}
          </p>
        </section>

        <section aria-labelledby="calculator-questions" className="flex flex-col gap-4">
          <h3 id="calculator-questions" className="text-lg font-semibold">
            Вопросы посетителю
          </h3>
          <TextField label="Заголовок" value={draft.title} maxLength={80} error={errors.title} onChange={(event) => edit({ title: event.target.value })} />
          {draft.parameters.map((parameter, index) => (
            <ParameterEditor
              key={`${removals}-${index}`}
              parameter={parameter}
              index={index}
              errors={errors}
              unused={unused.has(parameter.id)}
              canRemove={draft.parameters.length > 1}
              startsOpen={index === added}
              onChange={(next) => setParameter(index, next)}
              onRemove={() => removeParameter(index)}
            />
          ))}
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={full} onClick={() => addParameter(newSlider(freeId(draft, "q")))}>
              <Plus className="size-4" />
              Добавить ползунок
            </Button>
            <Button type="button" variant="outline" disabled={full} onClick={() => addParameter(newChoice(freeId(draft, "q")))}>
              <Plus className="size-4" />
              Добавить выбор
            </Button>
          </div>
        </section>

        <FormulaField
          draft={draft}
          error={errors.formula ?? formulaProblem(draft) ?? undefined}
          open={formulaOpen}
          onOpen={setFormulaOpen}
          onChange={(formula) => edit({ formula })}
        />

        <div className="flex flex-wrap items-center gap-3">
          {failure ? (
            <div className="basis-full">
              <FormAlert message={failure} />
            </div>
          ) : null}
          {saved ? (
            <div className="basis-full">
              <FormAlert tone="info" message="Калькулятор сохранён и виден на вашей витрине." />
            </div>
          ) : null}
          {asking === "examples" ? (
            <>
              <p role="status" className="basis-full text-sm">
                Цены остались как в шаблоне, а там они для примера. Сохранить с ними?
              </p>
              <Button type="button" disabled={busy} onClick={() => void save()}>
                Сохранить с этими ценами
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setAsking(null)
                  prices.current?.focus()
                }}
              >
                Изменить цены
              </Button>
            </>
          ) : (
            <Button type="submit" disabled={busy}>
              {busy ? "Сохраняем…" : "Сохранить калькулятор"}
            </Button>
          )}
          {published && asking === null ? (
            <Button type="button" variant="ghost" disabled={busy} onClick={() => setAsking("remove")}>
              Убрать калькулятор
            </Button>
          ) : null}
          {asking === "remove" ? (
            <>
              <span className="text-sm">Убрать калькулятор с витрины?</span>
              <Button type="button" variant="destructive" size="sm" disabled={busy} onClick={() => void remove()}>
                Да, убрать
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setAsking(null)}>
                Отмена
              </Button>
            </>
          ) : null}
        </div>
      </form>

      <section aria-labelledby="preview" className="flex flex-col gap-4 border-t border-border pt-6">
        <h3 id="preview" className="text-lg font-semibold">
          Так увидят посетители
        </h3>
        <CalculatorView key={JSON.stringify(draft)} calculator={draft} />
      </section>
    </>
  )
}

/** What stands in the form: a stored calculator or a template; `exampleSums` as in the form. */
interface Draft {
  calculator: Calculator
  exampleSums: string | null
}

function EditorBody({ stored, category }: { stored: Calculator | undefined; category: MyCreatorProfile["category"] }) {
  const { change } = useMyCalculator()
  const categories = useCategories()
  const [published, setPublished] = useState(stored)
  const asStored = useMemo<Draft | null>(() => (published ? { calculator: published, exampleSums: null } : null), [published])
  // The draft outlives the page (ADR 0061): the end of the session or a reload does not take an hour of work away.
  const kept = useKeptDraft<Draft | null>("calculator", asStored)
  const [draft, setDraft] = useState(kept.initial)
  useKeeping(kept.key, draft, asStored)
  /** What the last template took the place of, to put it back. */
  const [before, setBefore] = useState<Draft | null>(null)
  const [picking, setPicking] = useState(false)
  const [focusFirst, setFocusFirst] = useState(false)
  /** Grows when the draft is replaced as a whole, so the form starts anew. */
  const [round, setRound] = useState(0)
  const [note, setNote] = useState<string | null>(null)
  useUnsavedWarning(draft !== null && JSON.stringify(draft.calculator) !== JSON.stringify(published))

  const replace = (next: Draft | null, previous: Draft | null, text: string) => {
    setDraft(next)
    setBefore(previous)
    setPicking(false)
    setFocusFirst(true)
    setRound((count) => count + 1)
    setNote(text)
  }
  const showTemplates = (shown: boolean) => {
    setPicking(shown)
    setFocusFirst(true)
  }
  const pick = ({ name, calculator }: OfferedTemplate) =>
    replace(
      { calculator, exampleSums: sumsOf(calculator) },
      draft,
      `Шаблон ${quoted(name)} готов. Цены в нём для примера: поставьте свои и проверьте вопросы.${published ? " Пока вы не сохраните, посетители видят прежний калькулятор." : ""}`,
    )
  const saved = async (calculator: Calculator) => {
    setPublished(calculator)
    setDraft({ calculator, exampleSums: null })
    setBefore(null)
    setNote(null)
    kept.drop()
    await change(calculator, { revalidate: false })
    await refreshCabinet()
  }
  const startAnew = () => {
    kept.drop()
    replace(asStored, null, published ? "Вернули калькулятор, который сохранён." : "Начнём сначала: выберите шаблон.")
  }
  const removed = async () => {
    setPublished(undefined)
    replace(null, null, "Калькулятор убран с витрины.")
    await refreshCabinet()
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <div>
          <h2 className="text-2xl font-semibold">Калькулятор цены</h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Посетители отвечают на ваши вопросы и сразу видят примерную стоимость. Калькулятор показывается на вкладке вашей витрины.
            {draft && !published ? " Пока он не сохранён, посетители его не видят." : ""}
          </p>
        </div>
        {note ? <FormAlert tone="info" message={note} /> : null}
        <DraftNotice shown={kept.restored} onDrop={startAnew} />
        {draft && !picking ? (
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => showTemplates(true)}>
              <LayoutTemplate className="size-4" />
              Взять другой шаблон
            </Button>
            {before ? (
              <Button type="button" variant="outline" size="sm" onClick={() => replace(before, null, "Вернули то, что было до шаблона.")}>
                <Undo2 className="size-4" />
                Вернуть прежний
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {draft === null || picking ? (
        <TemplatePicker
          templates={offeredTemplates(categories, category)}
          focusFirst={focusFirst}
          onPick={pick}
          onCancel={draft ? () => showTemplates(false) : undefined}
        />
      ) : (
        <DraftForm
          key={round}
          initial={draft.calculator}
          published={published}
          exampleSums={draft.exampleSums}
          focusFirst={focusFirst}
          onChange={(calculator) => setDraft({ ...draft, calculator })}
          onSaved={(calculator) => void saved(calculator)}
          onRemoved={() => void removed()}
        />
      )}
    </div>
  )
}

function CalculatorEditorLoader({ category }: { category: MyCreatorProfile["category"] }) {
  const { calculator, isLoading, none, error, change } = useMyCalculator()
  if (isLoading) return <p className="text-sm text-muted-foreground">Загружаем…</p>
  if (error) return <LoadFailure message={errorTextOf(error)} onRetry={() => change()} />
  if (!calculator && !none) return null
  return (
    <WithCode>
      <EditorBody stored={calculator} category={category} />
    </WithCode>
  )
}

export function CalculatorEditor() {
  return <CreatorGate>{(profile) => <CalculatorEditorLoader category={profile.category} />}</CreatorGate>
}
