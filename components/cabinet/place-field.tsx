"use client"

import { useId } from "react"
import { CityField } from "@/components/cabinet/city-field"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import type { ShowcasePlace } from "@/lib/cabinet"

const OPTIONS = [
  { value: "CITY", label: "В своём городе" },
  { value: "NATIONWIDE", label: "Работаю по всей стране" },
] as const

interface PlaceFieldProps {
  value: ShowcasePlace
  onChange(place: ShowcasePlace): void
  error?: string
}

/** Where a showcase works (ADR 0065): one of the two, asked for before the review. The city is remembered while the other one is tried. */
export function PlaceField({ value, onChange, error }: PlaceFieldProps) {
  const id = useId()
  return (
    <fieldset className="flex flex-col gap-3" aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}>
      <legend className="mb-2 text-sm leading-none font-medium">Где вы работаете</legend>
      <p id={`${id}-hint`} className="text-sm text-muted-foreground">
        По городу вас находят в каталоге. Кто работает по всей стране, виден в любом городе.
      </p>
      <RadioGroup value={value.where} onValueChange={(where) => onChange({ ...value, where: where as ShowcasePlace["where"] })} aria-label="Где вы работаете" className="gap-1">
        {OPTIONS.map((option) => (
          <div key={option.value} className="flex items-center gap-2 pointer-coarse:min-h-11">
            <RadioGroupItem value={option.value} id={`${id}-${option.value}`} />
            <Label htmlFor={`${id}-${option.value}`} className="cursor-pointer py-1.5 font-normal">
              {option.label}
            </Label>
          </div>
        ))}
      </RadioGroup>
      {value.where === "CITY" ? <CityField value={value.city} onChange={(city) => onChange({ ...value, city })} /> : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </fieldset>
  )
}
