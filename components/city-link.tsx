"use client"

import type { ComponentProps } from "react"
import Link from "@/components/link"
import { useCity } from "@/hooks/use-city"
import { inCity } from "@/lib/city-memory"

/**
 * A link to a list that keeps the city the person has chosen (ADR 0061): it used to be forgotten on the way from one section to another.
 * The server draws the plain address, so a search engine follows that one.
 */
export function CityLink({ href, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  return <Link href={inCity(href, useCity())} {...props} />
}

/** The same for a form that sends a person to a list: the chosen city as hidden fields. */
export function CityFields() {
  const city = useCity()
  if (city === null) return null
  return (
    <>
      <input type="hidden" name="cityId" value={city.id} />
      <input type="hidden" name="cityName" value={city.name} />
    </>
  )
}
