/** The number of what waits behind the name of a queue; nothing to do is no number (ADR 0038). */
export function WaitingCount({ count }: { count: number | undefined }) {
  if (!count) return null
  return (
    <>
      <span className="sr-only">— ждут: </span>
      <span className="ml-1.5 tabular-nums opacity-70">{count}</span>
    </>
  )
}
