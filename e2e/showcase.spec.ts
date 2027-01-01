import { expect, test } from "./support/test"
import { solidPng } from "./support/image"
import { BASE_URL, ordersAreOn, prepareCreator, publishCreator, signIn } from "./support/world"

// The showcase after its publication (ADR 0065): the pause of orders and the link to share.

test("a master on a pause stays in the catalog, takes no orders and can be written to; the pause is lifted at once (AC-79)", async ({ page, browser }) => {
  test.skip(!(await ordersAreOn()), "the backend runs without orders")
  const creator = await prepareCreator("pause", { publish: true })
  const { items } = await creator.api.ok<{ items: { id: string }[] }>(creator.api.get("/me/listings"))
  await signIn(page, creator.person, "/cabinet")
  const pause = page.getByRole("region", { name: "Вы принимаете заказы" })
  await pause.getByRole("button", { name: "Взять паузу" }).click()
  const dialog = page.getByRole("dialog", { name: "Пауза в заказах" })
  await dialog.getByRole("button", { name: "Поставить на паузу" }).click()
  await expect(dialog.getByText("Выберите день, с которого вы снова принимаете заказы.")).toBeVisible()
  const until = new Date(Date.now() + 20 * 24 * 60 * 60_000).toISOString().slice(0, 10)
  const words = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(until))
  await dialog.getByLabel("Снова принимаю заказы с").fill(until)
  await dialog.getByRole("button", { name: "Поставить на паузу" }).click()
  await expect(dialog).toBeHidden()
  const paused = page.getByRole("region", { name: `Заказы на паузе до ${words}` })
  await expect(paused).toBeVisible()

  const guest = await (await browser.newContext()).newPage()
  const note = `Не принимает заказы до ${words}`
  await guest.goto(`${BASE_URL}/creators?q=${encodeURIComponent(creator.person.name.split(" ").pop()!)}`)
  await expect(guest.getByRole("article").filter({ hasText: creator.displayName }).getByText(note)).toBeVisible()
  await guest.goto(`${BASE_URL}/creators/${creator.creatorId}`)
  await expect(guest.getByText(note)).toBeVisible()
  await guest.goto(`${BASE_URL}/listings/${items[0]!.id}`)
  await expect(guest.getByText(note)).toBeVisible()
  await expect(guest.getByText("Оплата напрямую мастеру: EGG деньги не принимает")).toBeVisible()
  await expect(guest.getByRole("link", { name: "Написать" }).first()).toBeVisible()
  await expect(guest.getByRole("link", { name: "Заказать" })).toHaveCount(0)

  await paused.getByRole("button", { name: "Принимать заказы" }).click()
  await expect(pause).toBeVisible()
  await guest.reload()
  await expect(guest.getByRole("link", { name: "Заказать" }).first()).toBeVisible()
  await expect(guest.getByText(note)).toHaveCount(0)
  await guest.context().close()
  await creator.api.dispose()
})

test("the picture of the master stands on the cards and on the page of a listing (ADR 0078)", async ({ page }) => {
  const creator = await prepareCreator("face")
  type Mine = { displayName: string; bio: string; category: { id: string }; tags: string[]; city: { id: string } }
  const mine = await creator.api.ok<Mine>(creator.api.get("/me/creator-profile"))
  const avatarMediaId = await creator.api.upload(solidPng("face", [160, 60, 20]))
  await creator.api.ok(
    creator.api.put("/me/creator-profile", { displayName: mine.displayName, bio: mine.bio, categoryId: mine.category.id, tags: mine.tags, cityId: mine.city.id, avatarMediaId }),
  )
  await publishCreator(creator)
  const { items } = await creator.api.ok<{ items: { id: string }[] }>(creator.api.get("/me/listings"))

  await page.goto(`/listings?q=${encodeURIComponent(creator.person.name.split(" ").pop()!)}`)
  const card = page.getByRole("article").filter({ hasText: creator.listingTitle })
  await expect(card.getByRole("link", { name: creator.displayName }).locator("img")).toBeVisible()
  await page.goto(`/listings/${items[0]!.id}`)
  await expect(page.getByRole("link", { name: new RegExp(`${creator.displayName}\\s*Открыть витрину`) }).locator("img")).toBeVisible()
  await creator.api.dispose()
})

test("a click on a tab of a showcase draws no ring of the keyboard, the keys still do (ADR 0078)", async ({ page }) => {
  const creator = await prepareCreator("ring", { publish: true })
  await page.goto(`/creators/${creator.creatorId}`)
  const listings = page.getByRole("tab", { name: "Услуги и товары" })
  const ringOf = (name: string) => page.getByRole("tab", { name }).evaluate((tab) => getComputedStyle(tab).outlineStyle !== "none")
  await expect(async () => {
    await listings.click()
    await expect(listings).toHaveAttribute("aria-selected", "true", { timeout: 1000 })
  }).toPass()
  await expect(listings).toBeFocused()
  expect(await ringOf("Услуги и товары")).toBe(false)
  await page.keyboard.press("ArrowLeft")
  await expect(page.getByRole("tab", { name: "Портфолио" })).toBeFocused()
  expect(await ringOf("Портфолио")).toBe(true)
  await creator.api.dispose()
})

test("the link of a showcase is copied on a computer and given to the system window on a phone", async ({ page, browser }) => {
  const creator = await prepareCreator("share", { publish: true })
  const address = `${BASE_URL}/creators/${creator.creatorId}`
  // The browsers of the tests differ in what they let a page do with the clipboard, so the page gets one of its own that only remembers.
  const remember = () => {
    const told: unknown[] = []
    Object.assign(window, { told })
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (text: string) => void told.push(text) }, configurable: true })
    Object.defineProperty(navigator, "share", { value: async (data: unknown) => void told.push(data), configurable: true })
  }
  await page.addInitScript(remember)
  await signIn(page, creator.person, "/cabinet")
  await page.getByRole("button", { name: "Поделиться витриной" }).click()
  await expect(page.getByRole("button", { name: "Ссылка скопирована" })).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { told: unknown[] }).told)).toEqual([address])

  const phone = await browser.newContext({ hasTouch: true, viewport: { width: 375, height: 812 } })
  await phone.addInitScript(remember)
  const visitor = await phone.newPage()
  await visitor.emulateMedia({})
  await visitor.addInitScript(() => {
    const real = window.matchMedia.bind(window)
    window.matchMedia = (query) => (query === "(pointer: coarse)" ? { ...real(query), matches: true } : real(query))
  })
  await visitor.goto(address)
  await visitor.getByRole("button", { name: "Поделиться" }).click()
  await expect.poll(() => visitor.evaluate(() => (window as unknown as { told: unknown[] }).told)).toEqual([{ title: creator.displayName, url: address }])
  await phone.close()
  await creator.api.dispose()
})
