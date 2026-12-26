import { expect, test } from "@playwright/test"
import { foundListing } from "./support/catalog"
import { holdCode } from "./support/early"
import { Api, BASE_URL, messagingIsOn, ordersAreOn, prepareCreator, publishCreator } from "./support/world"

// AC-01, AC-04, AC-05 and AC-32 in the part of the web client.
test.describe("the public catalog", () => {
  test("a published showcase is on the public pages, in the HTML that comes without scripts, its card with its works (AC-01, AC-32, ADR 0036)", async ({ page, request }) => {
    const creator = await prepareCreator("catalog", { publish: true })

    const html = await (await request.get(`/creators?q=${encodeURIComponent(creator.person.name)}`)).text()
    expect(html, "the list of creators, as the server sends it").toContain(creator.displayName)

    const profile = await (await request.get(`/creators/${creator.creatorId}`)).text()
    expect(profile).toContain(creator.displayName)
    expect(profile).toContain(creator.listingTitle)

    await page.goto(`/creators?q=${encodeURIComponent(creator.person.name)}`)
    // The card shows the first works of the showcase (ADR 0036): the three of the prepared master.
    const card = page.locator("article").filter({ hasText: creator.displayName })
    await expect(card.getByTestId("creator-previews").locator("img")).toHaveCount(3)
    await page.getByRole("link", { name: new RegExp(creator.displayName) }).click()
    await expect(page.getByRole("heading", { name: creator.displayName })).toBeVisible()
    await expect(page.getByText("Посуда на гончарном круге.")).toBeVisible()
    // The sections of a showcase are tabs, and a visitor cannot hide them.
    await expect(page.getByRole("tab", { name: "Портфолио" })).toBeVisible()
    await expect(page.getByRole("button", { name: "Настроить разделы" })).toHaveCount(0)
  })

  test("every page carries the security headers, with the media origin in the policy", async ({ request }) => {
    for (const path of ["/", "/creators", "/login"]) {
      const headers = (await request.get(path)).headers()

      expect(headers["x-content-type-options"], path).toBe("nosniff")
      expect(headers["x-frame-options"], path).toBe("DENY")
      expect(headers["referrer-policy"], path).toBe("strict-origin-when-cross-origin")
      expect(headers["permissions-policy"], path).toContain("camera=()")
      expect(headers["content-security-policy"], path).toContain("frame-ancestors 'none'")
    }
  })

  test("a draft is not public, an unknown id is not found (AC-01, AC-05)", async ({ request }) => {
    const draft = await prepareCreator("draft")

    expect((await request.get(`/creators/${draft.creatorId}`)).status()).toBe(404)
    expect((await request.get("/creators/00000000-0000-0000-0000-000000000000")).status()).toBe(404)
    expect((await request.get("/api/v1/creators/" + draft.creatorId)).status()).toBe(404)
    const html = await (await request.get(`/creators?q=${encodeURIComponent(draft.person.name)}`)).text()
    expect(html).not.toContain(draft.displayName)
  })

  test("a work of the gallery opens on the whole screen and leads to the showcase of its creator (AC-04, ADR 0035)", async ({ page }) => {
    const creator = await prepareCreator("gallery", { publish: true })
    const anonymous = await Api.anonymous()
    const feed = await anonymous.ok<{ items: { creatorId: string; image: { width: number; height: number } }[] }>(anonymous.get("/gallery?limit=60"))
    await anonymous.dispose()
    const mine = feed.items.filter((item) => item.creatorId === creator.creatorId)
    expect(mine.length, "the works of the new showcase are in the feed").toBeGreaterThan(0)
    expect(mine[0]!.image.width).toBeGreaterThan(0)

    await page.goto("/gallery")
    // The tile stays a link to the showcase (a new tab, a crawler); a plain click opens the work instead.
    const tile = page.locator(`a[href="/creators/${creator.creatorId}"]`).first()
    await expect(tile).toBeVisible()
    await tile.click()
    const viewer = page.getByRole("dialog")
    await expect(viewer.locator("img").first()).toBeVisible()
    await expect(viewer).toContainText(creator.displayName)
    await expect(page).toHaveURL(`${BASE_URL}/gallery`)
    await viewer.getByRole("link", { name: "Витрина мастера" }).click()
    await expect(page).toHaveURL(new RegExp(`${BASE_URL}/creators/${creator.creatorId}$`))
  })

  test("on a phone a showcase has a small picture beside the name, its tabs in one row and its works on the first screen", async ({ page }) => {
    const creator = await prepareCreator("phone", { publish: true })
    await page.setViewportSize({ width: 375, height: 812 })

    await page.goto(`/creators/${creator.creatorId}`)
    const heading = page.getByRole("heading", { name: creator.displayName, level: 1 })
    await expect(heading).toBeVisible()
    const tabs = page.getByRole("tab")
    await expect(tabs.first()).toBeVisible()
    const tops = await tabs.evaluateAll((items) => items.map((item) => Math.round(item.getBoundingClientRect().top)))
    expect(new Set(tops).size, "the tabs are one row").toBe(1)
    const work = page.getByRole("button", { name: "Открыть работу" }).first()
    await expect(work).toBeVisible()
    const top = await work.evaluate((item) => item.getBoundingClientRect().top + window.scrollY)
    expect(top, "the first work starts on the first screen").toBeLessThan(812)
    expect(await page.evaluate(() => document.documentElement.scrollWidth), "nothing is wider than the phone").toBeLessThanOrEqual(375)
  })

  test("the works of a showcase and the photos of a listing open on the whole screen (ADR 0035)", async ({ page }) => {
    const creator = await prepareCreator("viewer", { publish: true })

    await page.goto(`/creators/${creator.creatorId}`)
    await page.getByRole("button", { name: "Открыть работу" }).first().click()
    const viewer = page.getByRole("dialog")
    await expect(viewer).toContainText("1 из 3")
    await expect(viewer.getByRole("button", { name: "Предыдущая" })).toHaveCount(0)
    await page.keyboard.press("ArrowRight")
    await expect(viewer).toContainText("2 из 3")
    await viewer.getByRole("button", { name: "Следующая" }).click()
    await expect(viewer).toContainText("3 из 3")
    await expect(viewer.getByRole("button", { name: "Следующая" })).toHaveCount(0)
    await page.keyboard.press("Escape")
    await expect(viewer).toBeHidden()

    await page.goto(`/listings?q=${encodeURIComponent(creator.person.name)}`)
    await foundListing(page, creator.listingTitle).getByRole("link", { name: new RegExp(creator.listingTitle) }).click()
    await page.getByRole("button", { name: `Открыть фото «${creator.listingTitle}» на весь экран` }).click()
    await expect(viewer.locator("img").first()).toBeVisible()
    await expect(viewer).toContainText(creator.listingTitle)
    await viewer.getByRole("button", { name: "Закрыть" }).click()
    await expect(viewer).toBeHidden()
  })

  test("the listings of the catalog show the type and the price of a listing", async ({ page }) => {
    const creator = await prepareCreator("listing", { publish: true })

    await page.goto(`/listings?type=READY_PRODUCT&q=${encodeURIComponent(creator.person.name)}`)
    const card = foundListing(page, creator.listingTitle)
    await expect(card).toContainText("Готовый товар")
    await expect(card).toContainText("2 500")
    await expect(card).toContainText(creator.person.name)
    await expect(card.getByRole("link", { name: "Написать" })).toBeVisible()
    await card.getByRole("link", { name: new RegExp(creator.listingTitle) }).click()
    await expect(page.getByRole("heading", { name: creator.listingTitle, level: 1 })).toBeVisible()
    // The page of one listing has the look of its card: the fact of the type, the maker as a link to the showcase, the way back.
    await expect(page.getByText("В наличии")).toBeVisible()
    await expect(page.getByRole("link", { name: new RegExp(`${creator.displayName}.*Открыть витрину`) })).toHaveAttribute("href", `/creators/${creator.creatorId}`)
    await page.getByRole("main").getByRole("link", { name: "Услуги и товары" }).click()
    await expect(page).toHaveURL(/\/listings$/)
  })

  test("a ready product is sold at its price, «Заказать» comes first, a listing without photos is one column (ADR 0037)", async ({ page }) => {
    const creator = await prepareCreator("price")
    const categories = await creator.api.ok<{ items: { id: string }[] }>(creator.api.get("/categories"))
    const serviceTitle = `Роспись ${creator.person.name}`
    await creator.api.ok(
      creator.api.post("/me/listings", {
        type: "SERVICE",
        title: serviceTitle,
        description: "Роспись кружки по вашему эскизу.",
        categoryId: categories.items[0]!.id,
        priceFromMinor: 120000,
        deliveryAvailable: false,
        durationText: "2 часа",
      }),
      201,
    )
    await publishCreator(creator)
    const listings = await creator.api.ok<{ items: { id: string; title: string }[] }>(creator.api.get(`/creators/${creator.creatorId}/listings`))
    const idOf = (title: string) => listings.items.find((listing) => listing.title === title)!.id

    await page.goto(`/listings/${idOf(creator.listingTitle)}`)
    const main = page.getByRole("main")
    // The block of the title: the type, the name and the price; the rails below show other listings with prices of their own.
    const head = main.getByRole("heading", { level: 1 }).locator("xpath=..")
    await expect(head.getByText(/^2\s500\s₽$/)).toBeVisible()
    await expect(head.getByText(/от 2\s500/)).toHaveCount(0)
    if ((await ordersAreOn()) && (await messagingIsOn())) {
      const order = await main.getByRole("link", { name: "Заказать" }).boundingBox()
      const write = await main.getByRole("link", { name: "Написать" }).boundingBox()
      expect(order!.x, "«Заказать» is the first button").toBeLessThan(write!.x)
    }

    await page.goto(`/listings/${idOf(serviceTitle)}`)
    await expect(head.getByText(/^от 1\s200\s₽$/)).toBeVisible()
    await expect(main.getByRole("button", { name: /Открыть фото/ })).toHaveCount(0)
    // Without photos the text takes a readable column, not the left half of the page beside an empty right half.
    const text = await main.getByRole("heading", { name: "Описание" }).locator("..").boundingBox()
    expect(text!.width).toBeGreaterThan(640)
    expect(text!.width).toBeLessThanOrEqual(768)
  })

  test("services and goods have the filters of the first web in a sidebar, the chips of what is set and the list view", async ({ page }) => {
    const creator = await prepareCreator("sidebar", { publish: true })

    await page.goto(`/listings?q=${encodeURIComponent(creator.person.name)}`)
    const sidebar = page.getByRole("complementary", { name: "Фильтры" })
    await sidebar.getByRole("link", { name: "Готовые товары" }).click()
    await expect(page).toHaveURL(/type=READY_PRODUCT/)
    await expect(sidebar.getByRole("link", { name: /Сбросить фильтры \(2\)/ })).toBeVisible()
    await expect(page.getByRole("article").filter({ hasText: creator.listingTitle })).toBeVisible()

    // The list view is in the address and stays with the filters; a chip takes its filter off.
    await page.getByRole("link", { name: "Списком" }).click()
    await expect(page).toHaveURL(/view=list/)
    await expect(page.getByRole("article").filter({ hasText: creator.listingTitle })).toBeVisible()
    await page.getByRole("link", { name: "Убрать фильтр: Готовые товары" }).click()
    await expect(page).not.toHaveURL(/type=/)
    await expect(page).toHaveURL(/view=list/)
  })

  // ADR 0022: the price, the stock, the order and the count come from the API.
  test("services and goods are filtered by price and stock, ordered and counted", async ({ page }) => {
    const creator = await prepareCreator("price", { publish: true })
    const card = foundListing(page, creator.listingTitle)

    // The search is fuzzy, so other makers of the run may be found too: the count is checked as a count, the card by itself.
    await page.goto(`/listings?q=${encodeURIComponent(creator.person.name)}`)
    await expect(card).toBeVisible()
    await expect(page.getByText(/^Найдено \d+ позици(я|и|й)$/)).toBeVisible()
    const sidebar = page.getByRole("complementary", { name: "Фильтры" })
    // The column of the filters moves with the page: nothing in it scrolls by itself.
    expect(
      await sidebar.evaluate((aside) =>
        [aside, ...aside.querySelectorAll("*")].some((element) => /auto|scroll/.test(getComputedStyle(element).overflowY)),
      ),
      "no scroll inside the scroll of the page",
    ).toBe(false)
    // The listing costs 2 500 ₽: a lower bound of 3 000 ₽ leaves it out, of 2 000 ₽ keeps it; the other filters stay. The price applies by
    // itself, as every other filter, with no button to press.
    // Its button is there for a screen reader only: one pixel wide, as the one of the search.
    expect((await sidebar.getByRole("button", { name: "Применить цену" }).boundingBox())?.width ?? 0).toBeLessThanOrEqual(1)
    await sidebar.getByLabel("Цена от, ₽").fill("3000")
    await expect(page).toHaveURL(/priceMin=3000/)
    await expect(page).toHaveURL(/q=/)
    await expect(card).toHaveCount(0)
    await sidebar.getByLabel("Цена от, ₽").fill("2000")
    await sidebar.getByLabel("Цена от, ₽").press("Enter")
    await expect(card).toBeVisible()
    await expect(page.getByRole("link", { name: /Убрать фильтр: от 2.000 ₽/ })).toBeVisible()

    await sidebar.getByRole("checkbox", { name: "Только в наличии" }).click()
    await expect(page).toHaveURL(/inStock=true/)
    await expect(card).toBeVisible()

    await page.getByRole("combobox", { name: "Порядок" }).click()
    await page.getByRole("option", { name: "Сначала дешевле" }).click()
    await expect(page).toHaveURL(/sort=PRICE_ASC/)
    await expect(page).toHaveURL(/priceMin=2000/)
    await expect(card).toBeVisible()

    // Its chip takes the price off, and the field follows the address.
    await page.getByRole("link", { name: /Убрать фильтр: от 2.000 ₽/ }).click()
    await expect(page).not.toHaveURL(/priceMin=/)
    await expect(sidebar.getByLabel("Цена от, ₽")).toHaveValue("")
  })

  test("on a tablet the masters stand two on a row, each card in one column", async ({ page }) => {
    await prepareCreator("tablet", { publish: true })
    await prepareCreator("tablet", { publish: true })
    await page.setViewportSize({ width: 768, height: 1024 })
    await page.goto("/creators")

    const cards = page.getByRole("main").getByRole("article")
    const first = (await cards.nth(0).boundingBox())!
    const second = (await cards.nth(1).boundingBox())!
    expect(second.y, "the second card is beside the first").toBeCloseTo(first.y, 0)
    expect(second.x).toBeGreaterThanOrEqual(first.x + first.width)
    // A narrow card keeps its buttons under the text, the two of them across the card.
    const name = (await cards.nth(0).getByRole("heading").boundingBox())!
    const profile = (await cards.nth(0).getByRole("link", { name: "Профиль" }).boundingBox())!
    expect(profile.y).toBeGreaterThan(name.y + name.height)
    expect(profile.width).toBeGreaterThan(first.width / 3)
    expect(await page.evaluate(() => document.documentElement.scrollWidth), "nothing is wider than the tablet").toBeLessThanOrEqual(768)
  })

  test.describe("on a phone", () => {
    test.use({ viewport: { width: 390, height: 800 } })

    test("the price applies while it is typed and the sheet stays open for the other bound; a chosen filter closes it", async ({ page }) => {
      await page.goto("/listings")
      await page.getByRole("button", { name: "Фильтры" }).click()
      const sheet = page.getByRole("dialog", { name: "Фильтры" })
      await sheet.getByLabel("Цена от, ₽").fill("1000")
      await expect(page).toHaveURL(/priceMin=1000/)
      await expect(sheet).toBeVisible()
      await sheet.getByLabel("Цена до, ₽").fill("90000")
      await expect(page).toHaveURL(/priceMax=90000/)
      await expect(sheet).toBeVisible()
      await sheet.getByRole("checkbox", { name: "Только в наличии" }).click()
      await expect(page).toHaveURL(/inStock=true/)
      await expect(page).toHaveURL(/priceMin=1000&priceMax=90000/)
      await expect(sheet).toBeHidden()
    })

    test("the filters are behind the button, a chosen filter closes the sheet and is counted on the button", async ({ page }) => {
      await page.goto("/creators")
      // The categories of the page are behind the button; the search is in the page, without a button of its own.
      await expect(page.getByRole("link", { name: "Тату", exact: true })).toBeHidden()
      // The button of the search is there for a screen reader only: one pixel wide.
      expect((await page.getByRole("button", { name: "Найти" }).boundingBox())?.width ?? 0).toBeLessThanOrEqual(1)

      await page.getByRole("button", { name: "Фильтры" }).click()
      const sheet = page.getByRole("dialog", { name: "Фильтры" })
      await expect(sheet.getByRole("link", { name: "Тату", exact: true })).toBeVisible()
      // The search of a city does not take the focus (a phone would raise its keyboard); the sheet itself does, so a screen reader lands in it.
      await expect(sheet.getByLabel("Город")).not.toBeFocused()
      await expect(sheet).toBeFocused()

      await sheet.getByRole("link", { name: "Тату", exact: true }).click()
      await expect(page).toHaveURL(/\/category\//)
      await expect(sheet).toBeHidden()
      await expect(page.getByRole("button", { name: /Фильтры/ })).toContainText("1")
    })
  })

  test("a search puts the master named exactly first, «Сначала новые» stays a choice (ADR 0039)", async ({ page }) => {
    // The one named by the query is published first, the one with the query inside its name after it, so the newest first is the opposite.
    const named = async (prefix: string, name: (word: string) => string, word?: string) => {
      const creator = await prepareCreator(prefix)
      const query = word ?? creator.person.name.split(" ").pop()!
      const categories = await creator.api.ok<{ items: { id: string }[] }>(creator.api.get("/categories"))
      await creator.api.ok(creator.api.put("/me/creator-profile", { displayName: name(query), categoryId: categories.items[0]!.id, cityId: creator.cityId }))
      await publishCreator(creator)
      return query
    }
    const word = await named("exact", (query) => query)
    await named("inside", (query) => `Студия ${query}`, word)

    await page.goto(`/creators?q=${word}`)
    // The names of the run differ by a number only, so the other masters of the run stand between as typos: only these two are compared.
    const names = page.getByRole("main").getByRole("article").getByRole("heading", { level: 3 }).filter({ hasText: word })
    await expect(names.nth(0)).toHaveText(word)
    await expect(names.nth(1)).toHaveText(`Студия ${word}`)
    const order = page.getByRole("combobox", { name: "Порядок мастеров" })
    await expect(order).toHaveText("По совпадению")

    await order.click()
    await page.getByRole("option", { name: "Сначала новые" }).click()
    await expect(page).toHaveURL(/[?&]sort=NEWEST/)
    await expect(names.nth(0)).toHaveText(`Студия ${word}`)
    await expect(names.nth(1)).toHaveText(word)
  })

  test("a search and a price typed before the code of the page arrives are applied when it does", async ({ page }) => {
    const arrive = await holdCode(page)
    await page.goto("/creators", { waitUntil: "commit" })
    await page.getByRole("searchbox", { name: "Имя, занятие или тег" }).fill("early")
    arrive()
    await expect(page).toHaveURL(/[?&]q=early/)

    const arriveAgain = await holdCode(page)
    await page.goto("/listings", { waitUntil: "commit" })
    const sidebar = page.getByRole("complementary", { name: "Фильтры" })
    await sidebar.getByLabel("Цена от, ₽").fill("3000")
    await sidebar.getByLabel("Цена до, ₽").fill("9000")
    arriveAgain()
    await expect(page).toHaveURL(/priceMin=3000/)
    await expect(page).toHaveURL(/priceMax=9000/)
  })

  test("the search filters while the person types, without a button to press", async ({ page }) => {
    const creator = await prepareCreator("live", { publish: true })
    await page.goto("/creators")
    await page.getByRole("searchbox", { name: "Имя, занятие или тег" }).fill(creator.person.name)
    await expect(page).toHaveURL(/[?&]q=live/)
    await expect(page.getByRole("article").filter({ hasText: creator.displayName })).toBeVisible()
  })
})
