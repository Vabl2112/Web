"use client"

import { Suspense, useEffect, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { MapPin } from "lucide-react"
import { CitySearch } from "@/components/catalog/city-search"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { rememberCity, useCity } from "@/hooks/use-city"
import { useSession } from "@/lib/auth/session"
import { type City, parseCatalogQuery, withCity } from "@/lib/catalog"
import { isCityList } from "@/lib/city-memory"

// On a phone too: the catalog, the feed and the gallery are chosen by the city there as well, and the menu of the phone has no city.
// It gives way to the buttons on the right of a narrow phone.
const TRIGGER = "touch-area flex min-w-0 shrink gap-1.5 rounded-full px-2.5 pointer-coarse:min-h-9 sm:gap-2 sm:px-3"

/** A phone has room for one word beside four buttons. */
function AllCities() {
  return (
    <>
      <span className="sm:hidden">Город</span>
      <span className="max-sm:hidden">Все города</span>
    </>
  )
}

function CityButton() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [open, setOpen] = useState(false)
  const { account, isCreator } = useSession()
  const remembered = useCity()
  const onList = isCityList(pathname)
  // The feed is mixed for the city too, and the front page of a buyer is the feed; a guest and a master are sent on from it.
  const onFeed = pathname === "/feed" || (pathname === "/" && account !== null && !isCreator)
  const { cityId, cityName } = onList || onFeed ? parseCatalogQuery(Object.fromEntries(params)) : {}
  // A list shows what its address says, so a link that somebody sent is what it is; every other page has the city chosen last.
  const shown = cityId ? { id: cityId, name: cityName ?? (remembered?.id === cityId ? remembered.name : "Город выбран") } : onList ? null : remembered

  useEffect(() => {
    if (cityId && cityName) rememberCity({ id: cityId, name: cityName })
    // A list opened for all the cities is a choice as well: the next section shows all of them.
    else if (onList && !cityId) rememberCity(null)
  }, [onList, cityId, cityName])

  const choose = (city: City | null) => {
    setOpen(false)
    rememberCity(city)
    if (onList || onFeed) router.push(withCity(pathname, params.toString(), city))
    else if (city) router.push(withCity("/creators", "", city))
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className={TRIGGER} aria-label={shown ? `${shown.name}, выбрать город` : "Все города, выбрать город"}>
          <MapPin className="size-4" />
          <span className="max-w-20 min-w-0 truncate max-[350px]:hidden sm:max-w-32">{shown?.name ?? <AllCities />}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" aria-label="Выбор города" className="w-72">
        <CitySearch label="Город" onPick={choose} />
        {shown ? (
          <Button type="button" variant="link" className="mt-2 h-auto p-0" onClick={() => choose(null)}>
            Показать все города
          </Button>
        ) : null}
      </PopoverContent>
    </Popover>
  )
}

/**
 * The button of the city next to the logo, as in the first prototype. The choice is the address of the catalog (`cityId` in the query),
 * the same filter the pages have, so it can be shared and nothing hides on its own. The browser remembers it too (ADR 0061): the links to
 * the lists carry it (`CityLink`), and a page without lists shows it.
 */
export function CityMenu() {
  return (
    <Suspense
      fallback={
        <Button variant="outline" size="sm" className={TRIGGER} disabled>
          <MapPin className="size-4" />
          <AllCities />
        </Button>
      }
    >
      <CityButton />
    </Suspense>
  )
}
