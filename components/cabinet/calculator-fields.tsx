import { type ReactNode, useState } from "react"
import { ChevronDown, Plus, Trash2 } from "lucide-react"
import { TextField } from "@/components/auth/text-field"
import { SelectField } from "@/components/cabinet/fields"
import { Button } from "@/components/ui/button"
import { type Calculator, type CalculatorParameter, type CalculatorRate, currencySign } from "@/lib/calculator"
import { MAX_OPTIONS, MAX_RATES, outlineOf, unusedNames, withKind } from "@/lib/calculator-draft"
import { quoted } from "@/lib/format"

/** The messages of the fields of the calculator, by the name the server gives a field. */
export type Errors = Record<string, string>

interface NumberFieldProps {
  label: string
  /** `NaN` is an empty field, like `undefined`. */
  value: number | undefined
  onChange(value: number | undefined): void
  error?: string
  min?: number
}

function NumberField({ label, value, onChange, error, min }: NumberFieldProps) {
  return (
    <TextField
      label={label}
      type="number"
      inputMode="decimal"
      step="any"
      min={min}
      value={value === undefined || Number.isNaN(value) ? "" : value}
      error={error}
      onChange={(event) => onChange(event.target.value === "" ? undefined : Number(event.target.value))}
    />
  )
}

interface FoldProps {
  /** What it is for a screen reader: the title alone may be empty while it is being written. */
  label: string
  title: string
  /** What is inside, in a line. */
  outline?: string
  open: boolean
  onOpen(open: boolean): void
  children: ReactNode
}

/** A part of the form that is folded until it is needed. */
function Fold({ label, title, outline, open, onOpen, children }: FoldProps) {
  return (
    <details aria-label={label} open={open} onToggle={(event) => onOpen(event.currentTarget.open)} className="group rounded-xl border border-border">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl p-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block text-sm font-medium">{title}</span>
          {outline ? <span className="mt-0.5 line-clamp-2 text-sm text-muted-foreground group-open:hidden">{outline}</span> : null}
        </span>
        <ChevronDown aria-hidden className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="px-4 pb-4">{children}</div>
    </details>
  )
}

interface RatesEditorProps {
  draft: Calculator
  errors: Errors
  onChange(rates: CalculatorRate[]): void
  onAdd(): void
}

/** The prices of the creator that the formula uses by name (ADR 0048); the visitor sees only what comes out. */
export function RatesEditor({ draft, errors, onChange, onAdd }: RatesEditorProps) {
  const rates = draft.rates ?? []
  const unused = unusedNames(draft)
  const set = (index: number, patch: Partial<CalculatorRate>) => onChange(rates.map((rate, i) => (i === index ? { ...rate, ...patch } : rate)))
  return (
    <div className="flex flex-col gap-4">
      {rates.map((rate, index) => (
        <div key={index} role="group" aria-label={rate.label || `Цена ${index + 1}`} className="flex flex-col gap-1">
          <div className="grid grid-cols-[1fr_auto] items-start gap-x-2 gap-y-3 sm:grid-cols-[1fr_10rem_auto]">
            <div className="col-span-2 sm:col-span-1">
              <TextField label="За что" value={rate.label} maxLength={60} error={errors[`rates[${index}].label`]} onChange={(event) => set(index, { label: event.target.value })} />
            </div>
            <NumberField
              label={`Цена, ${currencySign(draft.currency)}`}
              min={0}
              value={rate.value}
              error={errors[`rates[${index}].value`]}
              onChange={(value) => set(index, { value: value ?? Number.NaN })}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="mt-5.5"
              aria-label={`Убрать цену ${quoted(rate.label || String(index + 1))}`}
              onClick={() => onChange(rates.filter((_, i) => i !== index))}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
          {unused.has(rate.id) ? (
            <p className="text-sm text-muted-foreground">
              Пока не влияет на стоимость: добавьте в формулу имя <code className="font-mono">{rate.id}</code>.
            </p>
          ) : null}
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" className="self-start" disabled={rates.length >= MAX_RATES} onClick={onAdd}>
        <Plus className="size-4" />
        Добавить цену
      </Button>
    </div>
  )
}

interface OptionsEditorProps {
  parameter: CalculatorParameter
  at: string
  errors: Errors
  onChange(next: CalculatorParameter): void
}

function OptionsEditor({ parameter, at, errors, onChange }: OptionsEditorProps) {
  const options = parameter.options ?? []
  const setOptions = (next: typeof options, defaultOption = parameter.defaultOption ?? 0) =>
    onChange({ ...parameter, options: next, defaultOption: Math.min(defaultOption, next.length - 1) })
  return (
    <div className="flex flex-col gap-3 sm:col-span-2">
      <div>
        <p className="text-sm font-medium">Варианты ответа</p>
        <p className="text-sm text-muted-foreground">
          Число подставляется в расчёт. В шаблонах это множитель: 1 не меняет цену, 1,5 — в полтора раза дороже, 0 — без доплаты.
        </p>
      </div>
      {errors[`${at}.options`] ? (
        <p role="alert" className="text-sm text-destructive">
          {errors[`${at}.options`]}
        </p>
      ) : null}
      {options.map((option, position) => (
        <div key={position} className="grid grid-cols-[1fr_6rem_auto] items-start gap-2 sm:grid-cols-[1fr_8rem_auto]">
          <TextField
            label={`Вариант ${position + 1}`}
            value={option.label}
            error={errors[`${at}.options[${position}].label`]}
            onChange={(event) => setOptions(options.map((other, i) => (i === position ? { ...other, label: event.target.value } : other)))}
          />
          <NumberField
            label="Число"
            value={option.value}
            error={errors[`${at}.options[${position}].value`]}
            onChange={(value) => setOptions(options.map((other, i) => (i === position ? { ...other, value: value ?? Number.NaN } : other)))}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="mt-5.5"
            aria-label={`Убрать вариант ${position + 1}`}
            disabled={options.length <= 2}
            onClick={() => setOptions(options.filter((_, i) => i !== position))}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      ))}
      <div className="flex flex-wrap items-end gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={options.length >= MAX_OPTIONS}
          onClick={() => setOptions([...options, { label: `Вариант ${options.length + 1}`, value: 1 }])}
        >
          <Plus className="size-4" />
          Добавить вариант
        </Button>
        <div className="min-w-48">
          <SelectField
            label="Выбран сначала"
            value={String(parameter.defaultOption ?? 0)}
            options={options.map((option, position) => ({ value: String(position), label: option.label || `Вариант ${position + 1}` }))}
            error={errors[`${at}.defaultOption`]}
            onChange={(event) => onChange({ ...parameter, defaultOption: Number(event.target.value) })}
          />
        </div>
      </div>
    </div>
  )
}

interface ParameterEditorProps {
  parameter: CalculatorParameter
  index: number
  errors: Errors
  /** The formula does not have its name, so the answer changes nothing. */
  unused: boolean
  canRemove: boolean
  /** It has just been added, so it is there to be filled in; the others are a line each until they are opened. */
  startsOpen: boolean
  onChange(next: CalculatorParameter): void
  onRemove(): void
}

export function ParameterEditor({ parameter, index, errors, unused, canRemove, startsOpen, onChange, onRemove }: ParameterEditorProps) {
  const at = `parameters[${index}]`
  const [open, setOpen] = useState(startsOpen)
  const refused = Object.keys(errors).some((field) => field.startsWith(`${at}.`))
  const set = (patch: Partial<CalculatorParameter>) => onChange({ ...parameter, ...patch })
  return (
    <Fold label={`Вопрос ${index + 1}`} title={parameter.label || `Вопрос ${index + 1}`} outline={outlineOf(parameter)} open={open || refused} onOpen={setOpen}>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Вопрос посетителю" value={parameter.label} error={errors[`${at}.label`]} onChange={(event) => set({ label: event.target.value })} />
        <TextField
          label="Имя в формуле"
          value={parameter.id}
          hint={unused ? "Ответ пока не влияет на стоимость: этого имени нет в формуле." : "Латиница, цифры и _, с буквы."}
          error={errors[`${at}.id`]}
          onChange={(event) => set({ id: event.target.value })}
        />
        <SelectField
          label="Вид"
          value={parameter.kind}
          options={[
            { value: "SLIDER", label: "Ползунок (число)" },
            { value: "CHOICE", label: "Выбор из вариантов" },
          ]}
          onChange={(event) => onChange(withKind(parameter, event.target.value as CalculatorParameter["kind"]))}
        />
        {parameter.kind === "SLIDER" ? (
          <>
            <TextField label="Единица (необязательно)" value={parameter.unit ?? ""} maxLength={10} error={errors[`${at}.unit`]} onChange={(event) => set({ unit: event.target.value })} />
            <NumberField label="Наименьшее" value={parameter.min} error={errors[`${at}.min`]} onChange={(min) => set({ min })} />
            <NumberField label="Наибольшее" value={parameter.max} error={errors[`${at}.max`]} onChange={(max) => set({ max })} />
            <NumberField label="Шаг" value={parameter.step} error={errors[`${at}.step`]} onChange={(step) => set({ step })} />
            <NumberField label="Стоит сначала" value={parameter.defaultValue} error={errors[`${at}.defaultValue`]} onChange={(defaultValue) => set({ defaultValue })} />
          </>
        ) : (
          <OptionsEditor parameter={parameter} at={at} errors={errors} onChange={onChange} />
        )}
        <div className="sm:col-span-2">
          <Button type="button" variant="ghost" size="sm" disabled={!canRemove} onClick={onRemove}>
            <Trash2 className="size-4" />
            Убрать вопрос
          </Button>
        </div>
      </div>
    </Fold>
  )
}

interface FormulaFieldProps {
  draft: Calculator
  error: string | undefined
  open: boolean
  onOpen(open: boolean): void
  onChange(formula: string): void
}

/** The formula, folded while the prices stand apart from it: most masters never need it. A mistake in it unfolds it. */
export function FormulaField({ draft, error, open, onOpen, onChange }: FormulaFieldProps) {
  const names = [...(draft.rates ?? []), ...draft.parameters]
  return (
    <Fold
      label="Как считается стоимость"
      title="Как считается стоимость"
      outline="Формула. Менять её не обязательно."
      open={open || error !== undefined}
      onOpen={onOpen}
    >
      <div className="flex flex-col gap-3">
        <TextField
          label="Формула цены"
          value={draft.formula}
          maxLength={300}
          error={error}
          hint="Числа, имена цен и вопросов, + − * /, скобки и min(a, b), max(a, b). Результат — сумма в выбранной валюте."
          onChange={(event) => onChange(event.target.value)}
        />
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Добавить имя:</span>
          {names.map(({ id, label }, index) => (
            <Button key={index} type="button" variant="outline" size="sm" onClick={() => onChange(`${draft.formula} ${id}`.trim())}>
              <code className="font-mono">{id}</code>
              <span className="text-muted-foreground">{label}</span>
            </Button>
          ))}
        </div>
      </div>
    </Fold>
  )
}
