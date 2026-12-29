"use client"

import { useId } from "react"
import { SelectField } from "@/components/cabinet/fields"
import { Label } from "@/components/ui/label"
import type { CategoryFeature, ListingType } from "@/lib/catalog"

/** The features of a category that a listing of [type] may have: a feature for other types only is not offered. */
export function featuresOfType(features: CategoryFeature[], type: ListingType): CategoryFeature[] {
  return features.filter((feature) => feature.listingTypes.length === 0 || feature.listingTypes.includes(type))
}

/** The ids of the options of [features]: what a save may send; anything else (another category, an archived option) is left out. */
export function offeredOptions(features: CategoryFeature[]): Set<string> {
  return new Set(features.flatMap((feature) => feature.options.map((option) => option.id)))
}

function ManyOptions({ feature, chosen, onToggle }: { feature: CategoryFeature; chosen: string[]; onToggle(id: string): void }) {
  const id = useId()
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{feature.name}</legend>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {feature.options.map((option) => (
          <div key={option.id} className="flex items-center gap-2">
            <input
              id={`${id}-${option.id}`}
              type="checkbox"
              className="size-4 shrink-0 accent-foreground"
              checked={chosen.includes(option.id)}
              onChange={() => onToggle(option.id)}
            />
            <Label htmlFor={`${id}-${option.id}`} className="font-normal">
              {option.name}
            </Label>
          </div>
        ))}
      </div>
    </fieldset>
  )
}

interface FeatureFieldsProps {
  /** The features of the chosen category for the type of the listing. */
  features: CategoryFeature[]
  chosen: string[]
  onChange(chosen: string[]): void
}

/**
 * The features of the category of a listing in the cabinet (ADR 0023): a feature of kind `ONE` is a select ("Не выбрано" first), one of
 * kind `MANY` a row of boxes. All of them may stay empty.
 */
export function FeatureFields({ features, chosen, onChange }: FeatureFieldsProps) {
  if (features.length === 0) return null
  const toggle = (id: string) => onChange(chosen.includes(id) ? chosen.filter((option) => option !== id) : [...chosen, id])
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border p-4">
      <p className="text-sm text-muted-foreground">Характеристики помогают покупателям найти позицию в фильтрах каталога. Все необязательны.</p>
      {features.map((feature) => {
        if (feature.kind === "MANY") return <ManyOptions key={feature.id} feature={feature} chosen={chosen} onToggle={toggle} />
        const own = new Set(feature.options.map((option) => option.id))
        return (
          <SelectField
            key={feature.id}
            label={feature.name}
            placeholder="Не выбрано"
            options={feature.options.map((option) => ({ value: option.id, label: option.name }))}
            value={chosen.find((id) => own.has(id)) ?? ""}
            onChange={(event) => onChange([...chosen.filter((id) => !own.has(id)), ...(event.target.value ? [event.target.value] : [])])}
          />
        )
      })}
    </div>
  )
}
