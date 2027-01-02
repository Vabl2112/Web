import type { Page } from "@playwright/test"
import { solidPng } from "./support/image"
import { expect, test } from "./support/test"
import { ADMIN, Api, adminApi, boardIsOn, messagingIsOn, newPerson, ordersAreOn, prepareCreator, registerConfirmed, seenBy, signIn } from "./support/world"

// What a person sees and what is made when the connection breaks (ADR 0076).
const NO_CONNECTION = "Нет связи с сайтом. Проверьте интернет и попробуйте ещё раз."

/** The next call to [path] reaches the server, and its answer is lost on the way back. */
async function loseAnswer(page: Page, path: string) {
  await page.route(
    `**/api/v1${path}`,
    async (route) => {
      if (route.request().method() !== "POST") return route.fallback()
      expect((await route.fetch()).status()).toBe(201)
      await route.abort("connectionreset")
      await page.unroute(`**/api/v1${path}`)
    },
  )
}

const count = async (api: Api, path: string) => (await api.ok<{ items: unknown[] }>(api.get(path))).items.length

test("a listing whose answer was lost is not made twice, not even after a reload", async ({ page }) => {
  const creator = await prepareCreator("lost")
  await signIn(page, creator.person, "/cabinet/listings")
  const dialog = page.getByRole("dialog")
  await page.getByRole("button", { name: "Добавить позицию" }).click()
  await dialog.getByLabel("Название").fill("Ваза с узором")
  await dialog.getByLabel("Категория").selectOption({ index: 1 })
  await dialog.getByLabel(/^Цена/).fill("1000")
  await loseAnswer(page, "/me/listings")
  await dialog.getByRole("button", { name: "Сохранить" }).click()
  await expect(dialog.getByRole("alert")).toHaveText(NO_CONNECTION)
  await expect(dialog.getByLabel("Название")).toHaveValue("Ваза с узором")

  await page.reload()
  await page.getByRole("button", { name: "Добавить позицию" }).click()
  await expect(dialog.getByLabel("Название")).toHaveValue("Ваза с узором")
  await dialog.getByRole("button", { name: "Сохранить" }).click()
  await expect(dialog).toBeHidden()
  // The one of the preparation and this one.
  await expect(page.getByRole("main").getByText("Ваза с узором")).toHaveCount(1)
  expect(await count(creator.api, "/me/listings")).toBe(2)

  // The same words once more are a new listing: the first one has arrived.
  await page.getByRole("button", { name: "Добавить позицию" }).click()
  await dialog.getByLabel("Название").fill("Ваза с узором")
  await dialog.getByLabel("Категория").selectOption({ index: 1 })
  await dialog.getByLabel(/^Цена/).fill("1000")
  await dialog.getByRole("button", { name: "Сохранить" }).click()
  await expect(dialog).toBeHidden()
  expect(await count(creator.api, "/me/listings")).toBe(3)
})

test("a work and a post whose answers were lost are not made twice", async ({ page }) => {
  const creator = await prepareCreator("lost", { publish: true })
  await signIn(page, creator.person, "/cabinet/portfolio")
  const images = page.locator('input[type="file"]').first()
  await expect(images).toBeEnabled()
  await images.setInputFiles([solidPng("one", [20, 120, 60]), solidPng("two", [120, 20, 60])])
  await loseAnswer(page, "/me/portfolio-items")
  await page.getByRole("button", { name: "Добавить", exact: true }).click()
  await expect(page.getByRole("main").getByRole("alert").first()).toContainText(NO_CONNECTION)
  await page.getByRole("button", { name: "Добавить", exact: true }).click()
  await expect(page.locator("main ul img")).toHaveCount(5)
  expect(await count(creator.api, "/me/portfolio-items")).toBe(5)

  await page.goto("/cabinet/posts")
  await expect(images).toBeEnabled()
  await images.setInputFiles(solidPng("post", [20, 60, 120]))
  await page.getByRole("textbox").first().fill("Новая глазурь")
  await loseAnswer(page, "/me/posts")
  await page.getByRole("button", { name: "Опубликовать" }).click()
  await expect(page.getByRole("main").getByRole("alert").first()).toHaveText(NO_CONNECTION)
  await page.getByRole("button", { name: "Опубликовать" }).click()
  await expect(page.getByRole("textbox").first()).toHaveValue("")
  expect(await count(creator.api, "/me/posts")).toBe(1)
})

test("an order and a request whose answers were lost open when they are sent again", async ({ page }) => {
  const creator = await prepareCreator("lost", { publish: true })
  test.skip(!(await ordersAreOn()), "orders are off")
  const buyer = newPerson("lostbuyer")
  await registerConfirmed(buyer)
  const { items } = await creator.api.ok<{ items: { id: string }[] }>(creator.api.get("/me/listings"))
  await signIn(page, buyer, `/listings/${items[0]!.id}`)
  await page.getByRole("button", { name: "Заказать" }).first().click()
  const dialog = page.getByRole("dialog")
  await dialog.getByLabel("Что нужно сделать").fill("Две кружки")
  await loseAnswer(page, "/orders")
  await dialog.getByRole("button", { name: "Отправить запрос" }).click()
  await expect(dialog.getByRole("alert")).toHaveText(NO_CONNECTION)
  await dialog.getByRole("button", { name: "Отправить запрос" }).click()
  await expect(dialog.getByLabel("Что нужно сделать")).toBeHidden()

  if (!(await boardIsOn())) return
  await page.goto("/cabinet/tenders/new")
  // What is typed in the same moment the form appears may be lost in WebKit.
  await page.waitForLoadState("networkidle")
  await page.getByLabel("Что вам нужно").fill("Чашка с лисой")
  await page.getByLabel("Подробности").fill("На 300 мл")
  await page.getByLabel("Категория").selectOption({ index: 1 })
  await page.locator('input[type="file"]').first().setInputFiles(solidPng("fox", [200, 90, 40]))
  await expect(page.getByRole("button", { name: "Убрать фото 1" })).toBeVisible()
  await loseAnswer(page, "/tenders")
  await page.getByRole("button", { name: "Разместить заявку" }).click()
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(NO_CONNECTION)
  await page.getByRole("button", { name: "Разместить заявку" }).click()
  await expect(page.getByRole("heading", { name: "Чашка с лисой" })).toBeVisible()
  const api = await Api.login(buyer.email, buyer.password)
  expect(await count(api, "/orders")).toBe(1)
  await api.dispose()
})

test("a name, a text or an address without a space does not widen a page", async ({ page }) => {
  const long = (length: number) => "Щ".repeat(length)
  const creator = await prepareCreator("long")
  const { api, creatorId } = creator
  await api.ok(api.put("/me/name", { name: long(80) }))
  const categories = await api.ok<{ items: { id: string }[] }>(api.get("/categories"))
  const categoryId = categories.items[0]!.id
  await api.ok(api.put("/me/creator-profile", { displayName: long(80), bio: `https://example.org/${long(300)}`, categoryId, tags: [long(30)], cityId: creator.cityId }))
  const listing = await api.ok<{ id: string }>(
    api.post("/me/listings", { type: "READY_PRODUCT", title: long(100), description: long(900), categoryId, priceFromMinor: 9_999_999_900, deliveryAvailable: true, inStock: true, attributes: { [long(30)]: long(90) } }),
    201,
  )
  await api.ok(api.post("/me/creator-profile/submit"), 200)
  const admin = await adminApi()
  await admin.ok(admin.post(`/admin/creators/${creatorId}/content/approve`, await seenBy(admin, creator)), 204)
  await admin.ok(admin.post(`/admin/creators/${creatorId}/approve`, await seenBy(admin, creator)), 200)
  const buyer = newPerson("longbuyer")
  await registerConfirmed(buyer)
  const buyerApi = await Api.login(buyer.email, buyer.password)
  await buyerApi.ok(buyerApi.put("/me/name", { name: long(80) }))
  const paths = [`/creators/${creatorId}`, `/listings/${listing.id}`, `/listings?q=${encodeURIComponent(long(100))}`]
  const own = ["/cabinet", "/cabinet/listings", "/cabinet/posts", "/cabinet/account"]
  if (await ordersAreOn()) {
    const order = await buyerApi.ok<{ id: string; conversationId: string }>(buyerApi.post("/orders", { creatorId, listingId: listing.id, text: long(900) }), 201)
    own.push("/cabinet/orders", `/cabinet/orders/${order.id}`, `/cabinet/messages/${order.conversationId}`)
  }
  if (await boardIsOn()) {
    const tender = await buyerApi.ok<{ id: string }>(buyerApi.post("/tenders", { title: long(100), text: long(900), categoryId }), 201)
    own.push("/cabinet/tenders", `/cabinet/tenders/${tender.id}`)
  }
  await signIn(page, creator.person, "/cabinet/account")
  for (const path of [...paths, ...own]) {
    await page.goto(path)
    // A conversation opens as a window over the page.
    await expect(page.locator("main, [role=dialog]").getByText(/Щ{8}/).first()).toBeVisible()
    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 800 })
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), { message: `${path} at ${width}` }).toBeLessThanOrEqual(0)
    }
  }
})

test("a long word in the report of the search leaves the numbers on the screen (ADR 0077)", async ({ page }) => {
  const query = "щ".repeat(100)
  await page.route("**/api/v1/admin/search-report?**", (route) => route.fulfill({ json: { items: [{ query, area: "LISTINGS", searches: 12345, empty: 12345 }] } }))
  await signIn(page, ADMIN, "/admin/search")
  const table = page.getByRole("region", { name: "Запросы за месяц, таблица" })
  await expect(table.getByRole("cell", { name: query })).toBeVisible()
  await expect(table.getByRole("cell", { name: "12 345" })).toHaveCount(2)
  await page.setViewportSize({ width: 1280, height: 800 })
  expect(await table.evaluate((box) => box.scrollWidth - box.clientWidth), "the table is not wider than its box").toBeLessThanOrEqual(0)
  // On a phone the table moves in its own box, and the words keep a width that can be read.
  await page.setViewportSize({ width: 360, height: 800 })
  expect((await table.getByRole("cell", { name: query }).boundingBox())!.width).toBeGreaterThanOrEqual(140)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
})

test("a list that could not be read says why and is read again by its button", async ({ page, browser }) => {
  const buyer = newPerson("unread")
  await registerConfirmed(buyer)
  await signIn(page, buyer, "/cabinet/account")
  for (const [link, path, there] of [
    ["Подписки", "/me/subscriptions", /ни на кого не подписаны/],
    ["Лента", "/feed", /./],
  ] as const) {
    const address = new RegExp(`/api/v1${path}`)
    await page.route(address, (route) => route.abort("internetdisconnected"))
    await page.getByRole("link", { name: link, exact: true }).first().click()
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(NO_CONNECTION)
    await page.unroute(address)
    await page.getByRole("main").getByRole("button", { name: "Повторить" }).click()
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0)
    await expect(page.getByRole("main")).toContainText(there)
  }
  if (await messagingIsOn()) {
    await page.route(/\/api\/v1\/conversations/, (route) => route.abort("internetdisconnected"))
    await page.getByRole("button", { name: /^Сообщения/ }).first().click()
    const chat = page.getByRole("dialog", { name: "Сообщения" })
    await expect(chat.getByRole("alert")).toHaveText(NO_CONNECTION)
    await page.unroute(/\/api\/v1\/conversations/)
    await chat.getByRole("button", { name: "Повторить" }).click()
    await expect(chat.getByRole("alert")).toHaveCount(0)
  }
  const admin = await (await browser.newContext({ locale: "ru-RU" })).newPage()
  // Not "/admin", which goes on to the first tab by itself: Firefox breaks off the next `goto` then.
  await signIn(admin, ADMIN, "/admin/metrics")
  await admin.route(/\/api\/v1\/admin\/moderation\/queue/, (route) => route.abort("internetdisconnected"))
  await admin.goto("/admin/moderation")
  await expect(admin.getByRole("main").getByRole("alert")).toHaveText(NO_CONNECTION)
  await admin.unroute(/\/api\/v1\/admin\/moderation\/queue/)
  await admin.getByRole("main").getByRole("button", { name: "Повторить" }).click()
  await expect(admin.getByRole("main").getByRole("alert")).toHaveCount(0)
  await admin.context().close()
})

/** The API answers nothing but «busy» until the returned function is called, as during a deploy. */
async function silence(page: Page) {
  const busy = { status: 503, contentType: "application/problem+json", body: JSON.stringify({ title: "Busy", status: 503, code: "SERVICE_BUSY" }) }
  await page.route("**/api/v1/**", (route) => route.fulfill(busy))
  return () => page.unroute("**/api/v1/**")
}

test("a person who is signed in does not look like a guest while the site is silent, and is known again by itself (ADR 0089)", async ({ page }) => {
  const buyer = newPerson("silent")
  await registerConfirmed(buyer)
  await signIn(page, buyer, "/cabinet")
  const answer = await silence(page)
  await page.goto("/creators")
  await page.waitForLoadState("networkidle")
  const header = page.getByRole("banner")
  await expect(header.getByRole("link", { name: "Мастера" })).toBeVisible()
  await expect(header.getByRole("link", { name: "Войти" })).toHaveCount(0)

  await answer()

  await expect(header.getByRole("button", { name: /Меню аккаунта/ })).toBeVisible({ timeout: 20_000 })
})

test("a list that could not be read comes by itself when the site answers again (ADR 0089)", async ({ page }) => {
  const buyer = newPerson("silent")
  await registerConfirmed(buyer)
  await signIn(page, buyer, "/cabinet/account")
  await page.waitForLoadState("networkidle")
  const answer = await silence(page)
  await page.getByRole("link", { name: "Подписки" }).first().click()
  const main = page.getByRole("main")
  await expect(main.getByRole("alert")).toContainText("Сервис занят")
  await expect(main.getByText("Как только сайт ответит, всё загрузится само.")).toBeVisible()

  await answer()

  await expect(main.getByRole("alert")).toHaveCount(0, { timeout: 20_000 })
  await expect(main.getByText(/Вы пока ни на кого не подписаны/)).toBeVisible()
})
