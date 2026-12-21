import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import type { CreatorSummary, ListingSummary } from "@/lib/catalog"
import { CaughtUp, CreatorsColumn, CreatorsRail, ListingsRail } from "./feed-rails"

// The button reads the session and the API; the rails are checked without it.
vi.mock("@/components/catalog/subscribe-button", () => ({ SubscribeButton: () => <button>Подписаться</button> }))

const CERAMICS = { id: "0192f1c6-1111-7000-8000-000000000001", slug: "ceramics", name: "Керамика" }
const KAZAN = { id: "0192f1c6-2222-7000-8000-000000000002", name: "Казань" }

const creator: CreatorSummary = {
  id: "0192f1c6-2a7e-7d3a-9d6c-5b1f3a0c4e11",
  displayName: "Анна Керамика",
  category: CERAMICS,
  city: KAZAN,
  tags: [],
  verified: false,
  worksCount: 0,
  previews: [],
}

const listing: ListingSummary = {
  id: "0192f1c6-3333-7000-8000-000000000003",
  creator: { id: creator.id, displayName: "Анна Керамика" },
  creatorVerified: false,
  type: "READY_PRODUCT",
  title: "Кружка ручной работы",
  category: CERAMICS,
  priceFromMinor: 150000,
  currency: "RUB",
  deliveryAvailable: false,
}

describe("the rails of the feed", () => {
  it("offers masters to follow, with the city and a link to all masters of that city", () => {
    for (const html of [
      renderToStaticMarkup(<CreatorsRail creators={[creator]} cityId={KAZAN.id} />),
      renderToStaticMarkup(<CreatorsColumn creators={[creator]} cityId={KAZAN.id} />),
    ]) {
      expect(html).toContain('aria-label="Мастера для подписки"')
      expect(html).toContain(`href="/creators/${creator.id}"`)
      expect(html).toContain("Казань")
      expect(html).toContain("Подписаться")
      expect(html).toContain(`href="/creators?cityId=${KAZAN.id}"`)
    }
  })

  it("shows listings with the price and the master", () => {
    const html = renderToStaticMarkup(<ListingsRail listings={[listing]} />)

    expect(html).toContain('aria-label="Услуги и товары"')
    expect(html).toContain(`href="/listings/${listing.id}"`)
    expect(html).toContain("Кружка ручной работы")
    // A ready product is sold at its price, with no "от" in front (ADR 0037).
    expect(html).toMatch(/>1\s500\s₽</)
    expect(html).toContain("Анна Керамика")
    expect(html).toContain('href="/listings"')
  })

  it("stand outside the feed under their own name, the masters without buttons to follow (AC-61)", () => {
    const similar = { title: "Похожие мастера", href: "/creators?categoryId=x", more: "Все мастера" }
    const masters = renderToStaticMarkup(<CreatorsRail creators={[creator]} head={similar} subscribe={false} />)
    const goods = renderToStaticMarkup(<ListingsRail listings={[listing]} head={{ title: "Похожие", href: "/listings?categoryId=x", more: "Смотреть все" }} />)

    expect(masters).toContain('aria-label="Похожие мастера"')
    expect(masters).toContain('href="/creators?categoryId=x"')
    expect(masters).not.toContain("Подписаться")
    expect(goods).toContain('aria-label="Похожие"')
    expect(goods).toContain('href="/listings?categoryId=x"')
  })

  it("says where the posts of the subscriptions end", () => {
    expect(renderToStaticMarkup(<CaughtUp />)).toContain("Вы всё посмотрели")
  })
})
