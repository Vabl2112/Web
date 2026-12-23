import { type JsonLd as Data, scriptText } from "@/lib/json-ld"

/** Words about the page for the search engines; nothing of it is seen or run. */
export function JsonLd({ data }: { data: Data }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: scriptText(data) }} />
}
