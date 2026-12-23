import { expect, test, type APIRequestContext } from "@playwright/test"
import { BASE_URL, prepareCreator, publishCreator } from "./support/world"

/** The first HTML of a page, as a search engine that runs no scripts reads it. */
const htmlOf = async (request: APIRequestContext, path: string) => (await request.get(path)).text()

/** The backend keeps the content of the sitemap for a while (`EGG_CATALOG_SITEMAP_CACHE`, a second here), so a new page may come a little later. */
const expectInSitemap = (request: APIRequestContext, path: string) =>
  expect.poll(async () => (await htmlOf(request, "/sitemap.xml")).includes(`${path}</loc>`), { message: `${path} in the sitemap` }).toBe(true)

/** What the page says about itself for the search engines, by type. */
function structuredData(html: string): Record<string, { [key: string]: unknown }> {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((match) => JSON.parse(match[1]!))
  return Object.fromEntries(blocks.map((block) => [block["@type"], block]))
}

// The pages for search engines and for the previews of links: robots.txt, the sitemap and the Open Graph tags of a showcase.
test.describe("search engines", () => {
  test("robots.txt closes the private pages, the sitemap lists a published showcase, and the showcase has its preview", async ({ page, request }) => {
    const creator = await prepareCreator("seo", { publish: true })

    const robots = await (await request.get("/robots.txt")).text()
    expect(robots).toContain("Disallow: /cabinet")
    expect(robots).toMatch(/Sitemap: https?:\/\/\S+\/sitemap\.xml/)

    await expectInSitemap(request, `/creators/${creator.creatorId}`)

    await page.goto(`/creators/${creator.creatorId}`)
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", new RegExp(`^${creator.displayName}`))
    await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute("content", "EGG")
    await expect(page.getByRole("contentinfo")).toBeVisible()
    await creator.api.dispose()
  })

  test("the icons of the site are there, for a tab, a phone and a search", async ({ page, request }) => {
    await page.goto("/")
    const icons = await page.locator('link[rel="icon"], link[rel="apple-touch-icon"]').evaluateAll((links) => links.map((link) => link.getAttribute("href")!))
    expect(icons.map((href) => new URL(href, BASE_URL).pathname)).toEqual(["/favicon.ico", "/icon.svg", "/icon-192x192.png", "/apple-icon.png"])
    for (const href of icons) {
      const answer = await request.get(href)
      expect(answer.status(), href).toBe(200)
      expect(answer.headers()["content-type"], href).toMatch(/^image\//)
    }
  })

  // ADR 0051: every category has a page of its own with its own words, and one address.
  test("a category has a page with its own title and address, old links lead to it, and a part of a list is not for a search", async ({ page, request }) => {
    const creator = await prepareCreator("seo-category", { publish: true })
    const { items } = await creator.api.ok<{ items: { id: string; slug: string; name: string }[] }>(creator.api.get("/categories"))
    // The category the listing of `prepareCreator` is in, so its page is not empty.
    const listing = await creator.api.ok<{ items: { category: { id: string } }[] }>(creator.api.get(`/creators/${creator.creatorId}/listings`))
    const category = items.find(({ id }) => id === listing.items[0]!.category.id)!
    const address = `/listings/category/${category.slug}`

    await page.goto(address)
    await expect(page.getByRole("heading", { level: 1 })).toContainText(category.name)
    await expect(page).toHaveTitle(new RegExp(category.name))
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${BASE_URL}${address}`)
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0)
    await expect(page.getByRole("navigation", { name: "Вы здесь" }).getByRole("link", { name: "Услуги и товары" })).toHaveAttribute("href", "/listings")
    await expectInSitemap(request, address)

    // The order is the same page; a search in it is a part of it.
    await page.goto(`${address}?sort=PRICE_ASC`)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${BASE_URL}${address}`)
    await page.goto(`${address}?q=${encodeURIComponent(creator.person.name)}`)
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/)
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0)

    const old = await request.get(`/listings?categoryId=${category.id}&type=READY_PRODUCT`, { maxRedirects: 0 })
    expect(old.status()).toBe(308)
    expect(old.headers().location).toBe(`${address}?type=READY_PRODUCT`)
    expect((await request.get("/listings/category/no-such-category")).status()).toBe(404)
    await creator.api.dispose()
  })

  test("a showcase and a listing are in the first HTML as a whole, with their data for a search", async ({ request }) => {
    const creator = await prepareCreator("seo-data", { publish: true })
    const listings = await creator.api.ok<{ items: { id: string }[] }>(creator.api.get(`/creators/${creator.creatorId}/listings`))

    const showcase = await htmlOf(request, `/creators/${creator.creatorId}`)
    // The listing stands on the second tab: closed for a person, there for a search engine.
    expect(showcase).toContain(creator.listingTitle)
    expect(structuredData(showcase).ProfilePage).toMatchObject({ mainEntity: { name: creator.displayName } })
    expect(structuredData(showcase).BreadcrumbList).toBeDefined()

    const listing = await htmlOf(request, `/listings/${listings.items[0]!.id}`)
    expect(structuredData(listing).Product).toMatchObject({ name: creator.listingTitle, offers: { price: "2500.00", priceCurrency: "RUB" } })
    await creator.api.dispose()
  })

  test("the rest of a list has an address: a link without scripts, more of the list in place with them", async ({ page, request }) => {
    const creator = await prepareCreator("seo-more")
    const { items } = await creator.api.ok<{ items: { id: string }[] }>(creator.api.get("/categories"))
    const word = creator.person.name.split(" ").pop()!
    for (let at = 1; at <= 24; at += 1) {
      const listing = { type: "SERVICE", title: `Роспись ${word} номер ${at}`, description: "Роспись.", categoryId: items[0]!.id, deliveryAvailable: false }
      await creator.api.ok(creator.api.post("/me/listings", listing), 201)
    }
    await publishCreator(creator)
    const list = `/listings?q=${word}`

    // The link is in the first HTML; its page has the rest of the list and the way back.
    const [, rest] = (await htmlOf(request, list)).match(/<a [^>]*href="([^"]*cursor=[^"]*)"[^>]*>Показать ещё</) ?? []
    expect(rest).toBeDefined()
    const cards = page.getByRole("main").getByRole("article")
    await page.goto(rest!.replaceAll("&amp;", "&"))
    await expect(cards.first()).toBeVisible()
    await page.getByRole("link", { name: "К началу списка" }).click()
    await expect(page).not.toHaveURL(/cursor=/)

    // The first page is full: the click adds to it without leaving it.
    await expect(page.getByRole("link", { name: "Показать ещё" })).toBeVisible()
    const first = await cards.count()
    await page.getByRole("link", { name: "Показать ещё" }).click()
    await expect.poll(() => cards.count()).toBeGreaterThan(first)
    await expect(page).not.toHaveURL(/cursor=/)
    await creator.api.dispose()
  })
})
