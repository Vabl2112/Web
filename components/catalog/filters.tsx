import type { ReactNode, Ref } from "react"
import Link from "@/components/link"
import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { type CatalogQuery, type Category, LISTING_TYPES, LISTING_TYPE_LABELS, catalogHref, catalogPath, catalogSearch, withLinkedCategory } from "@/lib/catalog"
import { cn } from "@/lib/utils"

interface ChipProps {
  href: string
  active: boolean
  /** The subcategories: a filled pill without a border, so that the second row reads as a part of the first. */
  sub?: boolean
  children: ReactNode
}

/**
 * A filter as a link, so that it works without scripts and a filtered page can be shared. One look in every section (ADR 0061): the
 * masters, the gallery and the board of requests used to have a size each.
 */
export function Chip({ href, active, sub = false, children }: ChipProps) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={cn(
        "inline-flex items-center rounded-full border px-4 py-2 text-sm font-medium transition-colors pointer-coarse:min-h-11",
        active
          ? "border-foreground bg-foreground text-background"
          : sub
            ? "border-transparent bg-muted text-muted-foreground hover:bg-muted/80"
            : "border-border bg-card text-foreground hover:bg-muted",
      )}
    >
      {children}
    </Link>
  )
}

interface CategoryChipsProps {
  categories: Category[]
  basePath: string
  query: CatalogQuery
  /** Offer the subcategories of the chosen category too (the gallery filters by them). */
  withSubcategories?: boolean
}

/** "All" and every category as links: the filter is in the address, so it works without scripts and a filtered page can be shared. */
export function CategoryChips({ categories: offered, basePath, query, withSubcategories = false }: CategoryChipsProps) {
  const categories = withLinkedCategory(offered, query.category)
  const active = categories.find((category) => category.id === query.category?.id)
  const withoutCategory = { ...query, category: undefined, subcategory: undefined }
  return (
    <div className="flex flex-col gap-3">
      <nav aria-label="Категории" className="flex flex-wrap gap-2">
        <Chip href={catalogHref(basePath, withoutCategory)} active={active === undefined}>
          Все
        </Chip>
        {categories.map((category) => (
          <Chip
            key={category.id}
            href={catalogHref(basePath, { ...query, category, subcategory: undefined })}
            active={category.id === active?.id}
          >
            {category.name}
          </Chip>
        ))}
      </nav>
      {withSubcategories && active !== undefined && active.children.length > 0 ? (
        <nav aria-label="Подкатегории" className="flex flex-wrap gap-2">
          <Chip sub href={catalogHref(basePath, { ...query, subcategory: undefined })} active={query.subcategory === undefined}>
            Все подкатегории
          </Chip>
          {active.children.map((child) => (
            <Chip sub key={child.id} href={catalogHref(basePath, { ...query, subcategory: child })} active={child.id === query.subcategory?.id}>
              {child.name}
            </Chip>
          ))}
        </nav>
      ) : null}
    </div>
  )
}

/** The types of a listing as links, "All" first. */
export function TypeTabs({ basePath, query }: { basePath: string; query: CatalogQuery }) {
  return (
    <nav aria-label="Тип позиции" className="flex flex-wrap gap-2">
      <Chip href={catalogHref(basePath, { ...query, type: undefined })} active={query.type === undefined}>
        Все
      </Chip>
      {LISTING_TYPES.map((type) => (
        <Chip key={type} href={catalogHref(basePath, { ...query, type })} active={query.type === type}>
          {LISTING_TYPE_LABELS[type]}
        </Chip>
      ))}
    </nav>
  )
}

interface SearchFormProps {
  section: string
  query: CatalogQuery
  placeholder: string
  field?: Ref<HTMLInputElement>
  /** Called with the text on every change: `LiveSearch` uses it to filter as the person types. Without it the form sends `GET` on Enter. */
  onTextChange?: (text: string) => void
  /** More hidden fields of the form, such as the city the browser remembers (`CityFields`). */
  children?: ReactNode
}

/**
 * The filters of the address as hidden fields of a `GET` form of the section, so that a form of one filter (the search, the price) keeps
 * all the others. They are written the way `catalogHref` writes them, and the category that has a page of its own is in the `action`
 * (`catalogPath`), so the address after the form is the same as after a link.
 */
export function HiddenFilters({ section, query }: { section: string; query: CatalogQuery }) {
  return (
    <>
      {[...catalogSearch(section, query).entries()].map(([name, value]) => (
        <input key={`${name}=${value}`} type="hidden" name={name} value={value} />
      ))}
    </>
  )
}

/**
 * The search as the first prototype has it: a field with a magnifier and no button. It is still a plain form that sends `GET` on Enter, so
 * it works without scripts, and it keeps the other filters in hidden fields.
 */
export function SearchForm({ section, query, placeholder, field, onTextChange, children }: SearchFormProps) {
  return (
    <form action={catalogPath(section, query)} method="get" role="search" className="relative flex-1 sm:max-w-md">
      <HiddenFilters section={section} query={{ ...query, q: undefined }} />
      {children}
      <Search aria-hidden className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        ref={field}
        type="search"
        name="q"
        defaultValue={query.q ?? ""}
        placeholder={placeholder}
        maxLength={100}
        aria-label={placeholder}
        className="pl-10"
        onChange={onTextChange ? (event) => onTextChange(event.target.value) : undefined}
      />
      {/* A plain button, not the one of the design system: its padding would keep the "screen reader only" box from being one pixel. Tab goes
          past it: nobody would see the focus there, and Enter in the field does the same. */}
      <button type="submit" tabIndex={-1} className="sr-only">
        Найти
      </button>
    </form>
  )
}
