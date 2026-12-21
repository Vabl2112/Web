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
 * phone moves sideways in its own box instead of making the whole page wider than the screen.
 */
export function Table({ head, rows, keys }: { head: string[]; rows: string[][]; keys?: string[] }) {
  return (
    <div className="w-full overflow-x-auto">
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
                <td key={head[index]} className="py-2 pr-4">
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
