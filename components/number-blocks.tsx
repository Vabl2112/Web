import { cn } from "@/lib/utils"

/** A number with its title, as the tiles on top of a page of numbers; [note] is a line under it, such as a comparison. */
export function Tile({ title, value, note }: { title: string; value: string; note?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-border p-4">
      <span className="text-sm text-muted-foreground">{title}</span>
      <span className="text-3xl font-semibold">{value}</span>
      {note ? <span className="text-xs text-muted-foreground">{note}</span> : null}
    </div>
  )
}

/**
 * A plain table of numbers; a row is told apart by all of its cells, or by its key in [keys] when rows may repeat. A table wider than a
 * phone moves sideways in its own box instead of making the whole page wider than the screen; the box takes the focus, so that the arrows
 * move it, and [name] says what it is. With [words] the first column holds what people typed: a long word there breaks instead of pushing
 * the numbers off the screen (ADR 0077); otherwise it holds the name of a week or a month, which stays in one line.
 */
export function Table({ name, head, rows, keys, words = false }: { name: string; head: string[]; rows: string[][]; keys?: string[]; words?: boolean }) {
  return (
    <div role="region" aria-label={name} tabIndex={0} className="w-full overflow-x-auto rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-muted-foreground">
            {head.map((title) => (
              <th key={title} className="py-2 pr-4 font-medium">
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, at) => (
            <tr key={keys?.[at] ?? row.join("\u0000")} className="border-b border-border/50">
              {row.map((cell, index) => (
                <td key={head[index]} className={cn("py-2 pr-4", index === 0 && (words ? "min-w-40 wrap-anywhere" : "whitespace-nowrap"))}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
