import type { ComponentProps } from "react"
import NextLink from "next/link"

/**
 * The link of the site: the page it leads to is read on the click. Next would read it as soon as the link comes into sight, and a list of
 * cards then asks the server for a hundred pages nobody has chosen (ADR 0062); the click is no faster for it, since the pages are drawn
 * for every request anew.
 */
export default function Link(props: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={false} {...props} />
}
