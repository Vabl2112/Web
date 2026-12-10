/** A number with its title, as the tiles on top of a page of numbers. */
export function Tile({ title, value }: { title: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-border p-4">
      <span className="text-sm text-muted-foreground">{title}</span>
      <span className="text-3xl font-semibold">{value}</span>
    </div>
  )
}

/** A plain table of numbers; a row is told apart by all of its cells. */
export function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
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
        {rows.map((row) => (
          <tr key={row.join("\u0000")} className="border-b border-border/50">
            {row.map((cell, index) => (
              <td key={head[index]} className="py-2 pr-4">
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
