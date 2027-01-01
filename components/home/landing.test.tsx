import { renderToStaticMarkup } from "react-dom/server"
import { SWRConfig } from "swr"
import { describe, expect, it, vi } from "vitest"
import type { CreatorSummary, GalleryItem } from "@/lib/catalog"
import { FEATURES_KEY } from "@/lib/features"
import { shownFrontPage } from "@/lib/front-page"
import { Landing, previewOf } from "./landing"

// The header reads the session and the router; the landing is checked without it.
vi.mock("@/components/header", () => ({ Header: () => null }))

const IMAGE = { width: 1280, height: 960, variants: [{ width: 640, url: "https://media.example.org/m/640.webp" }] }

function work(n: number, creator = n): GalleryItem {
  return {
    id: `0192f1c6-0000-7000-8000-${String(n).padStart(12, "0")}`,
    creatorId: `0192f1c6-1111-7000-8000-${String(creator).padStart(12, "0")}`,
    author: { displayName: `Мастер ${creator}` },
    category: { id: "0192f1c6-2222-7000-8000-000000000001", slug: "ceramics", name: "Керамика" },
    image: IMAGE,
  } as GalleryItem
}

function creator(n: number, rating?: CreatorSummary["rating"]): CreatorSummary {
  return {
    id: `0192f1c6-1111-7000-8000-${String(n).padStart(12, "0")}`,
    displayName: `Мастер ${n}`,
    category: { id: "0192f1c6-2222-7000-8000-000000000001", slug: "ceramics", name: "Керамика" },
    tags: [],
    verified: false,
    worksCount: 3,
    rating,
    previews: [],
  }
}

const works = (count: number) => Array.from({ length: count }, (_, i) => work(i + 1))

describe("Landing", () => {
  it("shows the texts of the administrator and leaves out the hidden sections (ADR 0046)", () => {
    const texts = shownFrontPage()
    const page = shownFrontPage({
      hero: { badge: "Бета", title: "Найдите", highlight: "керамиста", description: "Одна строка." },
      why: { ...texts.why, title: "Зачем мы" },
      hiddenSections: ["STATS", "GALLERY", "INVITATION"],
    })
    const stats = [{ value: "12", label: "Мастеров" }]
    const html = renderToStaticMarkup(<Landing works={works(10)} creators={[creator(1, { average: 4.8, count: 3 })]} stats={stats} page={page} />)
    for (const text of ["Бета", "Найдите", "керамиста", "Одна строка.", "Зачем мы", "Талантливые мастера", "Лучшие мастера"]) expect(html).toContain(text)
    for (const text of ["Найди своего", "Художники, керамисты", "<dl", "Галерея работ", "Присоединяйтесь к EGG"]) expect(html).not.toContain(text)
  })

  it("has the sections of the first front page and leads to the masters and the registration", () => {
    const html = renderToStaticMarkup(<Landing works={works(10)} creators={[creator(1, { average: 4.8, count: 3 })]} stats={[]} />)

    for (const text of ["Платформа для творческих людей", "Найди своего", "Почему выбирают EGG", "Лучшие мастера", "Галерея работ", "Присоединяйтесь к EGG"]) {
      expect(html).toContain(text)
    }
    expect(html).toContain('href="/creators"')
    expect(html).toContain('href="/register"')
    expect(html).toContain('href="/login"')
    expect(html).toContain("4,8")
    expect(html).toContain("3 отзыва")
  })

  it("draws no numbers that nobody counted and no promise of safe deals", () => {
    const html = renderToStaticMarkup(<Landing works={works(10)} creators={[creator(1)]} stats={[]} />)

    expect(html).not.toMatch(/500\+|10K\+|25K\+/)
    expect(html).not.toContain("Довольных клиентов")
    expect(html).not.toContain("Безопасные сделки")
    expect(html).not.toContain("<dl")
  })

  it("draws the numbers that the API counted under the buttons", () => {
    const stats = [
      { value: "128", label: "Мастеров" },
      { value: "4,9", label: "Средний рейтинг" },
    ]
    const html = renderToStaticMarkup(<Landing works={[]} creators={[]} stats={stats} />)

    expect(html).toMatch(/<dt[^>]*>Мастеров<\/dt><dd[^>]*>128<\/dd>/)
    expect(html).toMatch(/<dt[^>]*>Средний рейтинг<\/dt><dd[^>]*>4,9<\/dd>/)
  })

  it("puts small numbers into a quiet line (ADR 0061)", () => {
    const stats = [{ value: "7", label: "Мастеров" }]
    const html = renderToStaticMarkup(<Landing works={[]} creators={[]} stats={stats} modestStats />)

    expect(html).toMatch(/<dt[^>]*>Мастеров<\/dt><dd[^>]*>7<\/dd>/)
    expect(html).not.toContain("sm:text-3xl\">7")
  })

  it("does not call the masters the best while some of them have no feedback", () => {
    const html = renderToStaticMarkup(<Landing works={[]} creators={[creator(1, { average: 5, count: 1 }), creator(2), creator(3)]} stats={[]} />)

    expect(html).toContain("Мастера EGG")
    expect(html).not.toContain("Лучшие мастера")
  })

  it("leads a future master through the registration into the cabinet, and the search to everything", () => {
    const html = renderToStaticMarkup(<Landing works={[]} creators={[]} stats={[]} />)

    expect(html).toContain('href="/register?returnTo=%2Fcabinet"')
    expect(html).toContain('action="/search"')
  })

  it("leaves out the masters and the gallery when there is nothing to show", () => {
    const html = renderToStaticMarkup(<Landing works={[]} creators={[]} stats={[]} />)

    expect(html).toContain("Найди своего")
    expect(html).not.toContain("Лучшие мастера")
    expect(html).not.toContain("Галерея работ")
    expect(html).not.toContain("<img")
  })

  it("tells how an order goes only while people can write to each other (ADR 0083)", () => {
    const told = (messaging: boolean) =>
      renderToStaticMarkup(
        <SWRConfig value={{ fallback: { [FEATURES_KEY]: { features: { messaging } } } }}>
          <Landing works={[]} creators={[]} stats={[]} />
        </SWRConfig>,
      )

    expect(told(true)).toContain("Напишите мастеру: он назовёт цену и срок")
    expect(told(false)).not.toContain("Как проходит заказ")
  })

  it("puts a work of the master on the card of the master", () => {
    const html = renderToStaticMarkup(<Landing works={[work(1, 7)]} creators={[creator(7)]} stats={[]} />)

    expect(html).toContain(`href="/creators/${creator(7).id}"`)
    expect(html.match(/<img /g)?.length).toBeGreaterThanOrEqual(2)
  })

  it("covers the card with the first work of the card of the master (ADR 0036), and with the initials when there is no picture at all", () => {
    const cover = { ...IMAGE, variants: [{ width: 640, url: "https://media.example.org/m/cover.webp" }] }
    const withWork = { ...creator(7), previews: [{ id: "0192f1c6-3333-7000-8000-000000000007", image: cover }] }
    const withCover = renderToStaticMarkup(<Landing works={[]} creators={[withWork]} stats={[]} />)
    const bare = renderToStaticMarkup(<Landing works={[]} creators={[creator(8)]} stats={[]} />)

    expect(withCover).toContain("cover.webp")
    expect(bare).not.toContain("<img")
    expect(bare).toMatch(/text-7xl[^>]*>М8?<\/span>|text-7xl[^>]*>[^<]+<\/span>/)
  })
})

describe("previewOf", () => {
  it("takes the works after the collage when there are enough of them, the first ones otherwise", () => {
    expect(previewOf(works(10)).map((item) => item.id)).toEqual(works(10).slice(4, 10).map((item) => item.id))
    expect(previewOf(works(7)).map((item) => item.id)).toEqual(works(7).slice(0, 6).map((item) => item.id))
  })
})
