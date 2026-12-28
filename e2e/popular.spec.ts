import { expect, request, test } from "./support/test"
import { solidPng } from "./support/image"
import { Api, BASE_URL, WEB_CLIENT, adminApi, prepareCreator, publishCreator } from "./support/world"

interface Item {
  id: string
  title: string
}

/** The counters reach the tables every second in the E2E stack and every minute in a stack started by hand. */
const FLUSH_WAIT = 90_000

// The suggestions of level 2 (ADR 0032), in the part of the web client.
/**
 * A city with room among its popular listings. The front page shows the first few, and every run of the week leaves one with the same number
 * of views, so on a database that has seen many runs one city would be full.
 */
async function quietCity(anonymous: Api): Promise<{ id: string; name: string }> {
  const starts = ["Тюм", "Омс", "Томс", "Пенз", "Курс", "Тамб", "Рязан", "Калуг", "Твер", "Псков", "Киро", "Липец", "Сарат", "Смол", "Астрах", "Влади"]
  for (const start of starts) {
    const { items } = await anonymous.ok<{ items: { id: string; name: string }[] }>(anonymous.get(`/cities?q=${encodeURIComponent(start)}&limit=1`))
    const city = items[0]!
    const popular = await anonymous.ok<{ items: Item[] }>(anonymous.get(`/listings/popular?cityId=${city.id}&limit=20`))
    if (popular.items.length < 4) return city
  }
  throw new Error("Every city of the list has popular listings already: start with an empty database.")
}

test.describe("popular and viewed", () => {
  test.beforeAll(async () => {
    await (await adminApi()).dispose()
  })

  test("a guest finds the listings opened before under «Вы смотрели», newest first, without the open one (AC-67)", async ({ page }) => {
    const first = await prepareCreator("viewed", { publish: true })
    const second = await prepareCreator("viewed", { publish: true })
    const listingOf = async (maker: typeof first) =>
      (await maker.api.ok<{ items: Item[] }>(maker.api.get(`/creators/${maker.creatorId}/listings`))).items[0]!

    const older = await listingOf(first)
    const newer = await listingOf(second)
    await page.goto(`/listings/${older.id}`)
    await expect(page.getByRole("heading", { name: older.title })).toBeVisible()
    // The scripts of the page note the listing, and in Safari they start after the page has loaded.
    await page.waitForFunction((id) => localStorage.getItem("egg.viewed")?.includes(id), older.id)
    await page.goto(`/listings/${newer.id}`)

    const onListing = page.getByRole("region", { name: "Вы смотрели" })
    await expect(onListing.getByText(older.title)).toBeVisible()
    await expect(onListing.getByText(newer.title)).toHaveCount(0)

    await page.goto("/")
    const onLanding = page.getByRole("region", { name: "Вы смотрели" })
    await expect(onLanding.getByText(newer.title)).toBeVisible()
    const text = (await onLanding.textContent()) ?? ""
    expect(text.indexOf(newer.title)).toBeGreaterThanOrEqual(0)
    expect(text.indexOf(newer.title)).toBeLessThan(text.indexOf(older.title))
    await first.api.dispose()
    await second.api.dispose()
  })

  test("the landing of a city shows the listings most viewed this week (AC-67)", async ({ page }) => {
    test.setTimeout(FLUSH_WAIT + 60_000)
    const anonymous = await Api.anonymous()
    const city = await quietCity(anonymous)
    const maker = await prepareCreator("popular")
    const categories = await maker.api.ok<{ items: { id: string }[] }>(maker.api.get("/categories"))
    const title = `Ваза ${maker.person.name}`
    const listing = await maker.api.ok<Item>(
      maker.api.post("/me/listings", {
        type: "READY_PRODUCT",
        title,
        description: "Ваза на гончарном круге.",
        categoryId: categories.items[0]!.id,
        cityId: city.id,
        priceFromMinor: 320000,
        deliveryAvailable: false,
        inStock: true,
      }),
      201,
    )
    await maker.api.ok(maker.api.post(`/me/listings/${listing.id}/photos`, { mediaId: await maker.api.upload(solidPng("vase", [143, 143, 47])) }), 201)
    await publishCreator(maker)

    const counted = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/v1/views" && response.request().method() === "POST")
    await page.goto(`/listings/${listing.id}`)
    expect((await counted).status()).toBe(204)
    // «Популярное» needs three views in the week; one address counts three guests of a listing a day (ADR 0032).
    for (const guest of [1, 2, 3]) {
      const browser = await request.newContext({
        baseURL: BASE_URL,
        extraHTTPHeaders: { "X-EGG-Client": WEB_CLIENT, "User-Agent": `Mozilla/5.0 (E2E guest ${guest})` },
      })
      const view = await browser.post("/api/v1/views", { data: { subject: "LISTING", id: listing.id, source: "DIRECT" } })
      expect(view.status()).toBe(204)
      await browser.dispose()
    }
    await expect
      .poll(
        async () => (await anonymous.ok<{ items: Item[] }>(anonymous.get(`/listings/popular?cityId=${city.id}&limit=20`))).items.map((item) => item.id),
        { timeout: FLUSH_WAIT },
      )
      .toContain(listing.id)

    await page.goto(`/?cityId=${city.id}&cityName=${encodeURIComponent(city.name)}`)
    const popular = page.getByRole("region", { name: `Популярное за неделю · ${city.name}` })
    await expect(popular.getByText(title)).toBeVisible()
    await anonymous.dispose()
    await maker.api.dispose()
  })
})
