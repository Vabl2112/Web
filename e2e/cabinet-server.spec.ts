import { type Browser, type BrowserContext, type Page, expect, test } from "./support/test"
import { Api, newPerson, prepareCreator, registerConfirmed, signIn } from "./support/world"

// The cabinet that comes from the page server with its data (AC-82, ADR 0067).

/** A page that hears of every error of the code: a page that the server has drawn otherwise than the browser would says so there. */
async function watched(browser: Browser, options: Parameters<Browser["newContext"]>[0]) {
  const context = await browser.newContext(options)
  const page = await context.newPage()
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(String(error)))
  page.on("console", (message) => {
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) errors.push(message.text())
  })
  return { context, page, errors }
}

/** A page as it is before any of our code runs. */
async function withoutCode(browser: Browser, storageState: Awaited<ReturnType<BrowserContext["storageState"]>>) {
  if (browser.browserType().name() !== "firefox") return browser.newContext({ storageState, javaScriptEnabled: false })
  // Playwright cannot open a page of Firefox with the scripts off, so there the files of the code never arrive.
  const context = await browser.newContext({ storageState })
  await context.route(/\/_next\/static\/.*\.js/, (route) => route.abort())
  return context
}

/** A master with an order, a request on the board with an answer to it, and a follower's subscription; and the buyer of them all. */
async function aBusyPair(name: string) {
  const master = await prepareCreator(name, { publish: true })
  const buyer = newPerson(`${name}-buyer`)
  await registerConfirmed(buyer)
  const api = await Api.login(buyer.email, buyer.password)
  const order = await api.ok<{ id: string }>(api.post("/orders", { creatorId: master.creatorId, text: "Кружка с лисой на заказ." }), 201)
  await api.ok(api.put(`/creators/${master.creatorId}/subscription`, {}))
  const { items: categories } = await api.ok<{ items: { id: string }[] }>(api.get("/categories"))
  const tender = await api.ok<{ id: string }>(
    api.post("/tenders", { title: `Чайник ${name}`, text: "Нужен чайник на четыре чашки.", categoryId: categories[0]!.id, photoMediaIds: [] }),
    201,
  )
  return { master, buyer, api, orderId: order.id, tenderId: tender.id }
}

test("the pages of the cabinet show the data of the person before any script has run (AC-82)", async ({ browser, page }) => {
  const { master, buyer, api, orderId, tenderId } = await aBusyPair("early")
  await signIn(page, master.person, "/cabinet")
  const listings = await master.api.ok<{ items: { title: string }[] }>(master.api.get("/me/listings"))
  const context = await withoutCode(browser, await page.context().storageState())
  const still = await context.newPage()

  await still.goto("/cabinet")
  await expect(still.getByRole("heading", { name: "Ждут вас" })).toBeVisible()
  await expect(still.getByRole("link", { name: /Заказы покупателей ждут ответа/ })).toBeVisible()
  await expect(still.getByText("Просмотры", { exact: true })).toBeVisible()
  await still.goto("/cabinet/orders")
  await expect(still.getByText("Кружка с лисой на заказ.")).toBeVisible()
  await still.goto(`/cabinet/orders/${orderId}`)
  await expect(still.getByRole("heading", { name: "История" })).toBeVisible()
  await still.goto("/cabinet/listings")
  await expect(still.getByText(listings.items[0]!.title).first()).toBeVisible()
  await still.goto("/cabinet/statistics")
  await expect(still.getByRole("heading", { name: "По неделям" })).toBeVisible()
  await still.goto("/cabinet/tenders")
  await expect(still.getByText("Чайник early").first()).toBeVisible()
  await still.goto(`/cabinet/tenders/${tenderId}`)
  await expect(still.getByRole("heading", { name: "Откликнуться на заявку" })).toBeVisible()

  // A form that would send itself without our code is not there, or is switched off: a password would go into the address.
  for (const path of ["profile", "account", "calculator", "portfolio", "posts", "statistics", "tenders/new", `tenders/${tenderId}`]) {
    await still.goto(`/cabinet/${path}`)
    await expect(still.getByRole("heading", { name: "Кабинет", exact: true })).toBeVisible()
    await expect(still.locator("main").locator("input:enabled, textarea:enabled, select:enabled"), path).toHaveCount(0)
    await expect(still.locator("main input[type=password]"), path).toHaveCount(0)
  }
  await context.close()

  await signInAnew(page, buyer, "/cabinet/subscriptions")
  const buyers = await withoutCode(browser, await page.context().storageState())
  const quiet = await buyers.newPage()
  await quiet.goto("/cabinet/subscriptions")
  await expect(quiet.getByRole("link", { name: /early/ }).first()).toBeVisible()
  await quiet.goto(`/cabinet/tenders/${tenderId}`)
  await expect(quiet.getByText("Откликов пока нет.")).toBeVisible()
  // The pages that everybody sees do not carry the data of the one who looks.
  const front = await quiet.request.get("/creators", { headers: { "Sec-Fetch-Dest": "document" } })
  expect(await front.text()).not.toContain(buyer.email)
  // Nor is the page of a person kept anywhere on the way.
  const own = await quiet.request.get("/cabinet/orders", { headers: { "Sec-Fetch-Dest": "document" } })
  expect(await own.text()).toContain(buyer.email)
  expect(own.headers()["cache-control"]).toContain("no-store")
  await buyers.close()
  await api.dispose()
})

async function signInAnew(page: Page, person: { email: string; password: string }, returnTo: string) {
  await page.context().clearCookies()
  await signIn(page, person as Parameters<typeof signIn>[1], returnTo)
}

test("the browser takes the page of the server over without drawing it anew, and tells the hours of its own time zone (AC-82)", async ({ browser, page }) => {
  const { master, api, orderId, tenderId } = await aBusyPair("zones")
  await signIn(page, master.person, "/cabinet")
  const { context, page: far, errors } = await watched(browser, {
    storageState: await page.context().storageState(),
    timezoneId: "Asia/Vladivostok",
  })
  const paths = ["", "/orders", `/orders/${orderId}`, "/listings", "/portfolio", "/posts", "/profile", "/calculator", "/statistics", "/account"]
  for (const path of [...paths, "/subscriptions", "/tenders", "/tenders?view=MINE", `/tenders/${tenderId}`, "/tenders/new"]) {
    await far.goto(`/cabinet${path}`)
    await expect(far.locator("main").getByText("Загружаем…")).toHaveCount(0)
    await expect(far.locator("fieldset:disabled")).toHaveCount(0)
    expect(errors, path).toEqual([])
  }

  const order = await master.api.ok<{ createdAt: string }>(master.api.get(`/orders/${orderId}`))
  const hour = new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Vladivostok" }).format(new Date(order.createdAt))
  await far.goto(`/cabinet/orders/${orderId}`)
  await expect(far.locator(`time[datetime="${order.createdAt}"]`).first()).toContainText(` в ${hour}`)
  await context.close()
  await api.dispose()
})

test("a person who signs in after another one in the same tab sees nothing of the first (AC-82)", async ({ page }) => {
  const { master, api } = await aBusyPair("shared")
  // The next person is a master too: the pages ask for the same lists under the same keys.
  const next = await prepareCreator("shared-next", { publish: true })
  await signIn(page, master.person, "/cabinet")
  // Opened as a document: the data of the master came with the page.
  await page.goto("/cabinet/orders")
  await expect(page.getByText("Кружка с лисой на заказ.")).toBeVisible()

  await expect(page.getByRole("button", { name: /^Уведомления, новых: \d/ })).toBeVisible()

  // The session ends without a word to the tab, and a public page offers to sign in: a move inside the tab, no load.
  await page.getByRole("link", { name: "EGG" }).first().click()
  await page.waitForURL((url) => url.pathname !== "/cabinet/orders")
  await page.context().clearCookies()
  await page.evaluate(() => {
    ;(window as unknown as { sameTab: boolean }).sameTab = true
    window.dispatchEvent(new CustomEvent("egg:offer-login", { detail: { reading: true } }))
  })
  await page.getByRole("link", { name: "Войти", exact: true }).last().click()
  await page.getByLabel("Почта").fill(next.person.email)
  await page.getByLabel("Пароль", { exact: true }).fill(next.person.password)
  // The answers come late, so whatever is left of the first person would show meanwhile.
  await page.route(/\/api\/v1\/(orders|tenders|me\/creator-profile|me\/inbox)/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1_500))
    await route.continue()
  })
  await page.getByRole("button", { name: "Войти", exact: true }).click()
  await page.waitForURL((url) => url.pathname !== "/login")
  await page.getByRole("button", { name: "Меню аккаунта" }).click()
  await page.getByRole("menuitem", { name: "Заказы" }).click()
  await page.waitForURL("**/cabinet/orders")
  await expect(page.getByRole("heading", { name: "Заказы" })).toBeVisible()
  await expect(page.locator("main").getByText("Загружаем…")).toBeVisible()
  await expect(page.getByText("Кружка с лисой на заказ.")).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Уведомления", exact: true })).toBeVisible()
  await expect(page.getByText(/^Активных заказов нет/)).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { sameTab?: boolean }).sameTab), "the tab was not loaded anew").toBe(true)
  await api.dispose()
})
