import Link from "@/components/link"
import { CityLink } from "@/components/city-link"
import { Button } from "@/components/ui/button"

interface NothingProps {
  /** What was asked for and is not there. */
  text: string
  /** The way on from here, most useful first. */
  ways?: { href: string; label: string; /** The address says itself whether a city is asked for. */ exact?: boolean }[]
}

/** An empty list that says what is not there and where to go on (ADR 0061), instead of «попробуйте другой запрос» for everything. */
export function Nothing({ text, ways = [] }: NothingProps) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-border p-6 text-center sm:p-8">
      <p className="text-pretty wrap-anywhere text-muted-foreground">{text}</p>
      {ways.length > 0 ? (
        <div className="flex flex-wrap justify-center gap-2">
          {ways.map(({ href, label, exact }) => (
            <Button key={label} asChild variant="outline">
              {exact ? <Link href={href}>{label}</Link> : <CityLink href={href}>{label}</CityLink>}
            </Button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
