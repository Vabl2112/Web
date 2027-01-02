import type { Page } from "@playwright/test"
import { solidPng } from "./support/image"
import { linkTo, waitForMail } from "./support/mail"
import { expect, test } from "./support/test"
import { Api, type Creator, type Person, messagingIsOn, newPerson, prepareCreator, registerConfirmed, signIn } from "./support/world"

// A tab that stays open for hours, and a version of the site that comes out meanwhile (ADR 0087).

const NOBODY = { status: 503, contentType: "application/problem+json", body: JSON.stringify({ title: "Busy", status: 503, code: "SERVICE_BUSY" }) }

/** The tab goes out of sight, or comes back. */
const sight = (page: Page, state: "hidden" | "visible") =>
  page.evaluate((next) => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => next })
    document.dispatchEvent(new Event("visibilitychange"))
  }, state)

/** Opens a page and waits for its code: before that nothing of ours knows that the tab is there. */
async function open(page: Page, path: string) {
  await page.goto(path)
  await page.waitForLoadState("networkidle")
}

/** A night with the tab out of sight; the clock of the page has been installed before. */
async function night(page: Page) {
  await sight(page, "hidden")
  await page.clock.fastForward("09:00:00")
  await sight(page, "visible")
}

/** Half a minute of a tab in sight, with time for the answers. */
async function halfMinute(page: Page) {
  await page.clock.runFor(31_000)
  await page.waitForTimeout(300)
}

async function buyerOf(prefix: string): Promise<{ buyer: Person; api: Api }> {
  const buyer = newPerson(prefix)
  await registerConfirmed(buyer)
  return { buyer, api: await Api.login(buyer.email, buyer.password) }
}

const write = (api: Api, path: string, text: string, more = {}) =>
  api.ok<{ id: string }>(api.post(path, { ...more, text, clientMessageId: crypto.randomUUID() }))

interface OwnListing {
  id: string
  title: string
  description: string
  category: { id: string }
}

/** The listing of the master and a change of its price, as from another device. */
async function listingOf(creator: Creator) {
  const listing = (await creator.api.ok<{ items: OwnListing[] }>(creator.api.get("/me/listings"), 200)).items[0]!
  const { title, description, category } = listing
  const costs = (priceFromMinor: number) =>
    creator.api.ok(creator.api.put(`/me/listings/${listing.id}`, { type: "READY_PRODUCT", title, description, categoryId: category.id, priceFromMinor, deliveryAvailable: false, inStock: true }), 200)
  return { path: `/listings/${listing.id}`, costs }
}

test("the bell goes on after a round that nobody has answered", async ({ page }) => {
  test.skip(!(await messagingIsOn()), "messages are off in this backend")
  const creator = await prepareCreator("bell", { publish: true })
  const { buyer, api } = await buyerOf("bell-buyer")
  const conversation = await write(api, "/conversations", "Здравствуйте!", { creatorId: creator.creatorId })
  await page.clock.install()
  await signIn(page, buyer, "/creators")
  await expect(page.getByRole("button", { name: "Уведомления", exact: true })).toBeVisible()

  await page.route("**/api/v1/**", (route) => route.fulfill(NOBODY))
  await halfMinute(page)
  await halfMinute(page)
  await page.unroute("**/api/v1/**")
  await write(creator.api, `/conversations/${conversation.id}/messages`, "Добрый день!")

  await expect(async () => {
    await halfMinute(page)
    await expect(page.getByRole("button", { name: "Уведомления, новых: 1" })).toBeVisible({ timeout: 100 })
  }).toPass({ timeout: 10_000 })
})

test("after midnight the messages say of which day they are", async ({ page }) => {
  test.skip(!(await messagingIsOn()), "messages are off in this backend")
  const creator = await prepareCreator("midnight", { publish: true })
  const { buyer, api } = await buyerOf("midnight-buyer")
  const conversation = await write(api, "/conversations", "Здравствуйте!", { creatorId: creator.creatorId })
  await page.clock.install()
  await signIn(page, buyer, `/cabinet/messages/${conversation.id}`)
  // In the list and in the conversation; today both have only the hour.
  const times = page.getByRole("dialog").locator("time")
  await expect(times).toHaveText([/^\d\d:\d\d$/, /^\d\d:\d\d$/])

  await page.clock.fastForward("24:00:00")
  await page.clock.runFor(61_000)
  await expect(times).toHaveText([/^\d+ [а-я]+\.?$/, /^\d+ [а-я]+\.?, \d\d:\d\d$/])
})

test("a session that has ended by itself is told as it is", async ({ page }) => {
  const { buyer } = await buyerOf("expired")
  await page.clock.install()
  await signIn(page, buyer, "/creators")
  await expect(page.getByRole("button", { name: "Меню аккаунта" })).toBeVisible()
  await page.context().clearCookies()
  await halfMinute(page)
  await expect(page.getByRole("alert").filter({ hasText: "Вы больше не в аккаунте. Войдите снова, чтобы видеть сообщения и заказы." })).toBeVisible()
})

test.describe("a tab that comes back after a night", () => {
  test("shows the page of today, unless something was begun on it", async ({ page, context }) => {
    const creator = await prepareCreator("night", { publish: true })
    const { path, costs } = await listingOf(creator)
    await page.clock.install()
    await open(page, path)
    const price = (on: Page) => on.getByText(/^(от\s)?2\s500\s₽$/).first()
    await expect(price(page)).toBeVisible()
    const begun = await context.newPage()
    await open(begun, "/listings")
    await begun.getByRole("searchbox").first().fill("ваза")
    await expect(begun).toHaveURL(/q=/)
    await begun.evaluate(() => (document.documentElement.dataset.kept = "yes"))
    await costs(300_000)

    await night(page)
    await expect(page.getByText(/^(от\s)?3\s000\s₽$/).first()).toBeVisible()
    await night(begun)
    await begun.waitForTimeout(1000)
    await expect(begun.locator("html")).toHaveAttribute("data-kept", "yes")
  })

  test("waits for the network that a computer does not have as it wakes up", async ({ page }) => {
    await page.clock.install()
    await open(page, "/creators")
    await page.evaluate(() => (document.documentElement.dataset.kept = "yes"))
    await page.route("**/api/v1/**", (route) => route.abort())
    await night(page)
    await page.waitForTimeout(500)
    await expect(page.locator("html")).toHaveAttribute("data-kept", "yes")
    await page.unroute("**/api/v1/**")
    await page.clock.runFor(61_000)
    await expect(page.locator("html")).not.toHaveAttribute("data-kept", "yes")
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  })

  test("does not open the link of a letter twice", async ({ page }) => {
    const person = newPerson("letter")
    const anonymous = await Api.anonymous()
    await anonymous.ok(anonymous.post("/auth/register", { ...person, consentVersion: "e2e", adultConfirmed: true }), 201)
    await page.clock.install()
    await open(page, linkTo(await waitForMail(person.email, /Подтвердите/), "/verify-email"))
    const confirmed = page.getByText("Адрес почты подтверждён.")
    await expect(confirmed).toBeVisible()
    await night(page)
    await page.waitForTimeout(1000)
    await expect(confirmed).toBeVisible()
  })

  test("an hour away changes nothing", async ({ page }) => {
    await page.clock.install()
    await open(page, "/creators")
    await page.evaluate(() => (document.documentElement.dataset.kept = "yes"))
    await sight(page, "hidden")
    await page.clock.fastForward("01:00:00")
    await sight(page, "visible")
    await page.waitForTimeout(1000)
    await expect(page.locator("html")).toHaveAttribute("data-kept", "yes")
  })
})

test.describe("a new version of the site behind an open page", () => {
  test("a form whose code is gone opens after the reload by itself", async ({ page }) => {
    test.skip(!(await messagingIsOn()), "messages are off in this backend")
    const creator = await prepareCreator("gone", { publish: true })
    const { buyer } = await buyerOf("gone-buyer")
    await signIn(page, buyer, `/creators/${creator.creatorId}`)
    const button = page.getByRole("button", { name: "Написать", exact: true }).first()
    await expect(button).toBeVisible()
    await page.waitForLoadState("networkidle")

    await page.route("**/_next/static/**", (route) => route.fulfill({ status: 404, body: "" }))
    await button.click()
    const notice = page.getByRole("alert").filter({ hasText: "Форма сообщения не открылась." })
    await expect(notice).toContainText("вышла новая версия сайта")
    await page.unroute("**/_next/static/**")
    await notice.getByRole("button", { name: "Обновить страницу" }).click()
    await expect(page.getByRole("dialog").getByRole("textbox")).toBeVisible()
  })

  test("asks once about leaving what is not saved", async ({ page }) => {
    const creator = await prepareCreator("once")
    await signIn(page, creator.person, "/cabinet/posts")
    // What is typed is kept as a draft; a photo is not, so leaving asks.
    await page.locator("input[type=file]").first().setInputFiles(solidPng("glaze", [40, 90, 120]))
    const asked: string[] = []
    page.on("dialog", (dialog) => {
      asked.push(dialog.type())
      void dialog.accept()
    })
    // The page server answers the router with a page of its own, as another version or a deploy does, and the browser loads the page anew.
    await page.route("**/gallery**", (route) => (route.request().headers()["rsc"] ? route.fulfill({ status: 503, contentType: "text/html", body: "" }) : route.continue()))
    await page.getByRole("link", { name: "Фотогалерея" }).first().click()
    await expect(page).toHaveURL(/\/gallery$/)
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    expect(asked).toEqual(["confirm"])
  })
})
