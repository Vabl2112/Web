import { isLabelled, ticksOf } from "@/lib/bar-scale"
import { cn } from "@/lib/utils"

interface Series<Row> {
  key: keyof Row
  label: string
  /** The class of the colour of the bars, such as `bg-chart-1`; the text never wears it. */
  color: string
}

interface BarChartProps<Row> {
  /** What the chart shows, for a screen reader; the numbers themselves are in the table under it. */
  label: string
  rows: Row[]
  /** What stands under the bars of a row. */
  nameOf(row: Row): string
  /** A shorter name for the line under the bars, where the names of the rows would run into each other on a phone. */
  tickOf?(row: Row): string
  series: readonly Series<Row>[]
}

const LABELS_ON_A_PHONE = 4
const LABELS_ON_A_COMPUTER = 7

/**
 * Bars side by side for a few series over the time, drawn with plain boxes: a library for that took more than the rest of the page
 * (ADR 0062). The numbers of a row show when the pointer is anywhere over its column; the page has them all in a table as well.
 */
export function BarChart<Row extends Record<string, unknown>>({ label, rows, nameOf, tickOf = nameOf, series }: BarChartProps<Row>) {
  const valueOf = (row: Row, key: keyof Row) => Number(row[key] ?? 0)
  const ticks = ticksOf(Math.max(0, ...rows.flatMap((row) => series.map(({ key }) => valueOf(row, key)))))
  const top = ticks.at(-1) ?? 1
  return (
    <figure data-chart="" aria-label={label} className="flex w-full max-w-3xl flex-col gap-3 text-xs text-muted-foreground">
      <div aria-hidden className="flex gap-2 pt-2">
        <div className="flex h-48 flex-col-reverse justify-between text-right tabular-nums sm:h-72">
          {ticks.map((tick) => (
            <span key={tick} className="h-0 leading-0">
              {tick}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-48 sm:h-72">
            <div className="absolute inset-0 flex flex-col-reverse justify-between">
              {ticks.map((tick) => (
                <div key={tick} className={cn("border-t", tick === 0 ? "border-border" : "border-border/50")} />
              ))}
            </div>
            <div className="absolute inset-0 flex">
              {rows.map((row, at) => (
                <div key={at} className="group relative flex h-full min-w-0 flex-1 justify-center hover:bg-muted/60">
                  <div className="flex w-4/5 items-end justify-center gap-0.5">
                    {series.map(({ key, color }) => (
                      <div
                        key={String(key)}
                        data-bar={String(key)}
                        style={{ height: `${(valueOf(row, key) / top) * 100}%` }}
                        className={cn("max-w-10 min-w-0 flex-1 rounded-t", color)}
                      />
                    ))}
                  </div>
                  <div
                    className={cn(
                      "pointer-events-none absolute top-2 z-10 hidden w-max flex-col gap-1.5 rounded-lg border border-border bg-popover px-3 py-2 text-popover-foreground shadow-lg group-hover:flex",
                      at < rows.length / 2 ? "left-full ml-1" : "right-full mr-1",
                    )}
                  >
                    <span className="font-medium">{nameOf(row)}</span>
                    {series.map(({ key, label: name, color }) => (
                      <span key={String(key)} className="flex items-center gap-2">
                        <i className={cn("size-2.5 rounded-xs", color)} />
                        <span className="text-muted-foreground">{name}</span>
                        <span className="ml-auto pl-3 font-medium tabular-nums">{valueOf(row, key)}</span>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex pt-2">
            {rows.map((row, at) => (
              <div key={at} className="relative h-4 min-w-0 flex-1">
                <span
                  className={cn(
                    "absolute whitespace-nowrap",
                    // The last one ends with its bars: in the middle of a narrow column it would hang over the edge of a phone.
                    at === rows.length - 1 ? "right-0 sm:right-1/2 sm:translate-x-1/2" : "left-1/2 -translate-x-1/2",
                    !isLabelled(at, rows.length, LABELS_ON_A_PHONE) && "max-sm:hidden",
                    !isLabelled(at, rows.length, LABELS_ON_A_COMPUTER) && "sm:hidden",
                  )}
                >
                  {tickOf(row)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <ul data-chart-legend="" className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-foreground">
        {series.map(({ key, label: name, color }) => (
          <li key={String(key)} className="flex items-center gap-1.5">
            <i aria-hidden className={cn("size-2.5 rounded-xs", color)} />
            {name}
          </li>
        ))}
      </ul>
    </figure>
  )
}
