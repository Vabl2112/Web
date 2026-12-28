import { randomUUID } from "node:crypto"
import { type Page, expect, test } from "./support/test"
import { solidPng } from "./support/image"
import { Api, messagingIsOn, newPerson, ordersAreOn, prepareCreator, publishCreator, registerConfirmed, signIn } from "./support/world"

// ADR 0061: what a phone has on its first screen, and the chat that behaves like a page there.
test.use({ viewport: { width: 375, height: 667 }, hasTouch: true })

const topOf = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!.y

test("a listing has its photos in one frame to swipe, and the price with the buttons always at hand (ADR 0061)", async ({ page }) => {
  const creator = await prepareCreator("phone-listing")
  const listings = await creator.api.ok<{ items: { id: string }[] }>(creator.api.get("/me/listings"))
  const listingId = listings.items[0]!.id
  for (const name of ["second", "third"]) {
    await creator.api.ok(creator.api.post(`/me/listings/${listingId}/photos`, { mediaId: await creator.api.upload(solidPng(name, [90, 60, 150])) }), 201)
  }
  await publishCreator(creator)

  // The photos are swiped before the scripts of the page have come, as on a slow connection.
  let release = () => {}
  const swiped = new Promise<void>((done) => (release = done))
  await page.route("**/_next/static/**/*.js*", async (route) => {
    await swiped
    await route.continue()
  })
  await page.goto(`/listings/${listingId}`, { waitUntil: "commit" })
  const third = page.getByRole("button", { name: "Открыть фото 3 из 3" })
  await expect(page.getByText("1 / 3")).toBeVisible()
  await third.evaluate((photo) => photo.scrollIntoView({ inline: "center", block: "nearest" }))
  release()
  await expect(page.getByText("3 / 3")).toBeVisible()

  const bar = page.getByTestId("listing-bar")
  await expect(bar).toContainText(/2\s500\s₽/)
  await expect(bar.getByRole("link", { name: "Написать" })).toBeInViewport()
  if (await ordersAreOn()) await expect(bar.getByRole("link", { name: "Заказать" })).toBeInViewport()
  // The two buttons are drawn once: each holds the window it opens.
  await expect(page.getByRole("main").getByRole("link", { name: "Написать" })).toHaveCount(1)

  await page.getByRole("button", { name: /^Открыть фото «/ }).evaluate((photo) => photo.scrollIntoView({ inline: "center", block: "nearest" }))
  await expect(page.getByText("1 / 3")).toBeVisible()
  // Nothing is wider than the screen, and the bar leaves the footer free.
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
  await page.getByRole("contentinfo").evaluate((footer) => footer.scrollIntoView({ block: "end" }))
  const [barBox, footerBox] = [(await bar.boundingBox())!, (await page.getByRole("contentinfo").boundingBox())!]
  expect(barBox.y + barBox.height, "the bar ends above the footer").toBeLessThanOrEqual(footerBox.y + 1)
})

test("the works of a showcase start on the first screen, two masters of the list are seen at once (ADR 0061)", async ({ page }) => {
  const creator = await prepareCreator("phone-works", { publish: true })

  await page.goto(`/creators/${creator.creatorId}`)
  await expect(page.getByRole("tab", { name: "Портфолио" })).toBeInViewport()
  expect(await topOf(page, "[role=tabpanel] img")).toBeLessThan(520)

  await page.goto("/creators")
  const second = (await page.locator("main article").nth(1).boundingBox())!
  expect(second.y, "the works of the second master").toBeLessThan(667 - 100)
})

test("«назад» leads from a conversation to the list and from the list to the page; a page opened from the chat leads back to it (ADR 0061)", async ({ page }) => {
  test.skip(!(await messagingIsOn()), "messaging is off in this backend")
  const creator = await prepareCreator("phone-chat", { publish: true })
  const buyer = newPerson("phone-buyer")
  await registerConfirmed(buyer)
  const api = await Api.login(buyer.email, buyer.password)
  await api.ok(api.post("/conversations", { creatorId: creator.creatorId, text: "Здравствуйте! Есть кружки?", clientMessageId: randomUUID() }))
  const orders = await ordersAreOn()
  if (orders) await api.ok(api.post("/orders", { creatorId: creator.creatorId, text: "Две кружки в синей глазури." }), 201)
  await api.dispose()

  await signIn(page, buyer, "/creators")
  const address = page.url()
  await page.getByRole("button", { name: /^Сообщения/ }).first().click()
  const chat = page.getByRole("dialog", { name: "Сообщения" })
  const row = chat.getByRole("button", { name: new RegExp(creator.displayName) })
  await row.click()
  const talk = chat.getByRole("list", { name: "Переписка" })
  await expect(talk.getByText("Здравствуйте! Есть кружки?")).toBeVisible()
  // The window has the whole screen, and an order takes one line of it until it is opened.
  await expect.poll(async () => chat.boundingBox()).toEqual({ x: 0, y: 0, width: 375, height: 667 })
  if (orders) {
    const strip = chat.getByRole("region", { name: "Заказы" })
    expect((await strip.boundingBox())!.height).toBeLessThan(70)
    await expect(strip.getByRole("button", { name: "Отозвать" })).toHaveCount(0)
    await strip.getByRole("button", { name: /Запрос заказа/ }).click()
    await expect(strip.getByRole("button", { name: "Отозвать" })).toBeVisible()
  }

  await page.goBack()
  await expect(row).toBeVisible()
  await row.click()
  await chat.getByRole("link", { name: creator.displayName }).click()
  await expect(page).toHaveURL(new RegExp(`/creators/${creator.creatorId}$`))
  await expect(chat).toHaveCount(0)
  await page.goBack()
  await expect(talk.getByText("Здравствуйте! Есть кружки?")).toBeVisible()
  // The arrow and the cross of the window take the same way, so nothing of the chat is left behind in the history.
  await chat.getByRole("button", { name: "Все диалоги" }).click()
  await expect(row).toBeVisible()
  await chat.getByRole("button", { name: "Закрыть" }).click()
  await expect(chat).toHaveCount(0)
  await expect(page).toHaveURL(address)
  await expect.poll(() => page.evaluate(() => (history.state as { eggChat?: unknown }).eggChat ?? null)).toBeNull()
})
