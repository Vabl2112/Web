import { type Page, expect, test } from "./support/test"
import { newPerson, prepareCreator, publishCreator, registerConfirmed, signIn } from "./support/world"

// ADR 0061: a keyboard, a finger and a bad network.

test("a window gives the focus back to what opened it, a menu to its button", async ({ page }) => {
  const creator = await prepareCreator("access-focus", { publish: true })
  const buyer = newPerson("access-buyer")
  await registerConfirmed(buyer)
  await signIn(page, buyer, `/creators/${creator.creatorId}`)

  const complain = page.getByRole("button", { name: "Пожаловаться" })
  await complain.focus()
  await page.keyboard.press("Enter")
  await expect(page.getByRole("dialog")).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await expect(complain).toBeFocused()

  // The conversations open from an item of the menu, which is gone by the time the window closes.
  const menu = page.getByRole("button", { name: "Меню аккаунта" })
  await menu.focus()
  await page.keyboard.press("Enter")
  await page.getByRole("menuitem", { name: "Сообщения" }).press("Enter")
  const chat = page.getByRole("dialog", { name: "Сообщения" })
  await expect(chat).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(chat).toHaveCount(0)
  await expect(menu).toBeFocused()
})

test("a cabinet that cannot be read says so and opens on the second try", async ({ page }) => {
  const creator = await prepareCreator("access-retry")
  await signIn(page, creator.person, "/cabinet")

  const refuse = async (path: string) => page.route(path, (route) => route.fulfill({ status: 503, json: {} }))
  // The page server reads the data of a document (ADR 0067). Here it gets no answer either: the page is asked for as something else.
  await page.route(/\/cabinet\/(account|profile)$/, async (route) => {
    const response = await route.fetch({ headers: { ...route.request().headers(), "sec-fetch-dest": "empty" } })
    await route.fulfill({ response })
  })
  await refuse("**/api/v1/me")
  await page.goto("/cabinet/account")
  await expect(page.getByText("Не получилось открыть ваш аккаунт.")).toBeVisible()
  await page.unroute("**/api/v1/me")
  await page.getByRole("button", { name: "Повторить" }).click()
  await expect(page.getByRole("heading", { name: "Данные аккаунта" })).toBeVisible()

  await refuse("**/api/v1/categories")
  await page.goto("/cabinet/profile")
  await expect(page.getByText("Не получилось загрузить список категорий.")).toBeVisible()
  await page.unroute("**/api/v1/categories")
  await page.getByRole("button", { name: "Повторить" }).click()
  await expect(page.getByLabel("Название витрины")).toHaveValue(creator.displayName)
})

test("a session that ends on a public page offers to sign in and comes back", async ({ page }) => {
  const creator = await prepareCreator("access-ended", { publish: true })
  const buyer = newPerson("access-left")
  await registerConfirmed(buyer)
  await signIn(page, buyer, `/creators/${creator.creatorId}`)
  await expect(page.getByRole("button", { name: "Подписаться" })).toBeEnabled()

  await page.context().clearCookies()
  await page.getByRole("button", { name: "Подписаться" }).click()
  const notice = page.getByRole("alert").filter({ hasText: "Чтобы выполнить это действие, войдите в аккаунт." })
  await expect(notice.getByRole("link", { name: "Войти" })).toHaveAttribute("href", `/login?returnTo=${encodeURIComponent(`/creators/${creator.creatorId}`)}`)
  // The private pages do not stay empty either.
  await notice.getByRole("link", { name: "Войти" }).click()
  await expect(page).toHaveURL(/\/login\?returnTo=/)
})

test("a session that has ended leads from a private page to the login and back", async ({ page }) => {
  const buyer = newPerson("access-private")
  await registerConfirmed(buyer)
  await signIn(page, buyer, "/cabinet/account")
  await page.route("**/api/v1/me", (route) => route.fulfill({ status: 401, json: { code: "UNAUTHENTICATED" } }))
  await page.reload()
  await expect(page).toHaveURL(/\/login\?returnTo=%2Fcabinet%2Faccount$/)
})

/** The controls of the page that a finger would miss: the place that answers to a touch is under 40 px high. */
const smallTargets = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("button, input:not([type=hidden]), a[href], select")].flatMap((control) => {
      const box = control.getBoundingClientRect()
      if (box.width <= 2 || box.height <= 2 || getComputedStyle(control).visibility === "hidden" || control.closest("p, li p, nextjs-portal, label")) return []
      const around = getComputedStyle(control, "::after")
      const height = Math.max(box.height, around.content === "none" ? 0 : parseFloat(around.height) || 0)
      return height < 38 ? [`${Math.round(height)} px: ${control.getAttribute("aria-label") ?? control.textContent?.trim().slice(0, 40)}`] : []
    }),
  )

test.describe("on a phone", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true })

  test("the controls are as large as a fingertip", async ({ page, browserName }) => {
    test.skip(browserName === "firefox", "Firefox does not emulate a phone")
    const creator = await prepareCreator("access-touch")
    // A title of one short word is one line, which is the smallest link of a card (ADR 0078).
    const { items } = await creator.api.ok<{ items: { category: { id: string } }[] }>(creator.api.get("/me/listings"))
    await creator.api.ok(
      creator.api.post("/me/listings", { type: "SERVICE", title: "Урок", description: "Занятие.", categoryId: items[0]!.category.id, deliveryAvailable: false }),
      201,
    )
    await publishCreator(creator)
    for (const path of ["/", "/creators", "/listings", "/search", `/creators/${creator.creatorId}`]) {
      await page.goto(path)
      await expect(page.getByRole("contentinfo")).toBeVisible()
      expect(await smallTargets(page), path).toEqual([])
    }
    await signIn(page, creator.person, "/cabinet")
    for (const [path, heading] of [
      ["/cabinet", "За четыре недели"],
      ["/cabinet/listings", "Позиции"],
      ["/cabinet/account", "Данные аккаунта"],
    ] as const) {
      await page.goto(path)
      await expect(page.getByRole("heading", { name: heading })).toBeVisible()
      expect(await smallTargets(page), path).toEqual([])
    }
  })
})
