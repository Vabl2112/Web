import { expect, test } from "@playwright/test"
import { Api, newPerson, prepareCreator, registerConfirmed, signIn } from "./support/world"

// The header as in the first prototype: its sections; services and goods are one of them.
test("the header has the sections of the prototype", async ({ page }) => {
  await page.goto("/")

  const header = page.getByRole("banner")
  for (const name of ["Мастера", "Фотогалерея", "Услуги и товары"]) {
    await expect(header.getByRole("link", { name })).toBeVisible()
  }
  await expect(header.getByRole("link", { name: "Товары", exact: true })).toHaveCount(0)
  await header.getByRole("link", { name: "Услуги и товары" }).click()
  await expect(page).toHaveURL(/\/listings$/)
  await expect(page.getByRole("heading", { name: "Услуги и товары", level: 1 })).toBeVisible()
})

// A person with a keyboard does not go through the whole header on every page.
test("the first link of a page leads past the header", async ({ page, browserName }) => {
  await page.goto("/creators")
  const skip = page.getByRole("link", { name: "Перейти к содержанию" })
  // Safari goes to links with Tab only when its owner has asked for that in the settings.
  if (browserName === "webkit") await skip.focus()
  else await page.keyboard.press("Tab")
  await expect(skip).toBeFocused()
  await expect(skip).toBeInViewport()
  await page.keyboard.press("Enter")
  await expect(page.locator("#content")).toBeFocused()
  await page.keyboard.press("Tab")
  await expect(page.getByRole("banner").locator(":focus")).toHaveCount(0)
})

// The front page of the first web: a guest gets the landing made of real works and masters.
test("a guest gets the landing of the first front page", async ({ page }) => {
  await prepareCreator("landing", { publish: true })
  await page.goto("/")

  await expect(page.getByRole("heading", { name: "Найди своего мастера", level: 1 })).toBeVisible()
  await expect(page.getByText("Платформа для творческих людей")).toBeVisible()
  const main = page.getByRole("main")
  await expect(main.getByRole("link", { name: "Найти мастера" })).toHaveAttribute("href", "/creators")
  await expect(main.getByRole("link", { name: "Начать продавать" })).toHaveAttribute("href", "/register?returnTo=%2Fcabinet")
  for (const name of ["Почему выбирают EGG", "Галерея работ", "Присоединяйтесь к EGG"]) {
    await expect(page.getByRole("heading", { name, level: 2 })).toBeVisible()
  }
  // The row of three masters calls them the best only when all three have feedback; with fewer masters there is no row (ADR 0061).
  const anonymous = await Api.anonymous()
  const { items: first } = await anonymous.ok<{ items: { rating?: unknown }[] }>(anonymous.get("/creators?sort=RATING&limit=3"))
  await anonymous.dispose()
  const rated = first.every((creator) => creator.rating !== undefined)
  await expect(page.getByRole("heading", { name: "Лучшие мастера", level: 2 })).toHaveCount(first.length === 3 && rated ? 1 : 0)
  await expect(page.getByRole("heading", { name: "Мастера EGG", level: 2 })).toHaveCount(first.length === 3 && !rated ? 1 : 0)
  // The collage and the gallery are works of the gallery, each leading to its showcase.
  await expect(page.getByRole("link", { name: /^Витрина: / }).first()).toHaveAttribute("href", /^\/creators\/[0-9a-f-]{36}$/)
  await expect(page.getByRole("link", { name: /^Работа: / }).first()).toHaveAttribute("href", /^\/creators\/[0-9a-f-]{36}$/)
  // The numbers under the buttons are counted by the API (AC-53): a published showcase is at least one master and three works; the
  // "happy clients" of the first page, which nobody counts, are not drawn.
  const numbers = page.getByRole("main").locator("dl").first()
  await expect(numbers.getByText(/^Мастер(а|ов)?$/)).toBeVisible()
  await expect(numbers.getByText(/^Работ(а|ы)? в галерее$/)).toBeVisible()
  const masters = await numbers.locator("dd").first().textContent()
  expect(Number((masters ?? "").replace(/\s/g, ""))).toBeGreaterThanOrEqual(1)
  await expect(page.getByText("Довольных клиентов")).toHaveCount(0)
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Условия использования" }).first()).toBeVisible()
})

// The UI review: on a phone the first screen held only words and two buttons. Now it holds what a buyer came for.
test("on a phone the first screen of the landing has the search, the categories and works", async ({ page }) => {
  await prepareCreator("first-screen", { publish: true })
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto("/")

  const main = page.getByRole("main")
  const search = main.getByRole("searchbox", { name: "Мастер, услуга или вещь" })
  const categories = main.getByRole("navigation", { name: "Категории мастеров" })
  const works = main.getByRole("list", { name: "Новые работы" })
  for (const part of [search, categories, works, main.getByRole("link", { name: "Найти мастера" })]) {
    const box = await part.boundingBox()
    expect(box, "on the first screen").not.toBeNull()
    expect(box!.y + box!.height, "on the first screen").toBeLessThanOrEqual(812)
  }
  await expect(categories.getByRole("link").first()).toHaveAttribute("href", /^\/creators\/category\/[a-z0-9-]+$/)
  await expect(works.getByRole("link").first()).toHaveAttribute("href", /^\/creators\/[0-9a-f-]{36}$/)
  expect(await page.evaluate(() => document.documentElement.scrollWidth), "nothing is wider than the phone").toBeLessThanOrEqual(375)

  // The search leads to the masters and the things at once (`search.spec.ts`).
  await search.fill("керамика")
  await search.press("Enter")
  await expect(page).toHaveURL(/\/search\?q=/)
})

// After the sign-in, as in the first web: a master goes to his or her own page, a buyer gets the feed (ADR 0025).
test("a signed-in master goes to the own showcase, a buyer gets the feed", async ({ page }) => {
  const creator = await prepareCreator("home-master", { publish: true })
  // Signed in on another page first: "/" sends a master on at once, and the helper waits for the address it was given.
  await signIn(page, creator.person, "/gallery")
  await page.goto("/")
  await expect(page).toHaveURL(new RegExp(`/creators/${creator.creatorId}$`))

  await page.context().clearCookies()
  const buyer = newPerson("home-buyer")
  await registerConfirmed(buyer)
  await signIn(page, buyer, "/")
  await expect(page.getByRole("heading", { name: "Лента", level: 1 })).toBeAttached()
  await expect(page.getByRole("region", { name: "Мастера для подписки" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Найди своего мастера" })).toHaveCount(0)
})

// The board with a category used to be the front page: such an address now opens the gallery.
test("an old address of the front page with a category opens the gallery", async ({ page }) => {
  await page.goto("/?categoryId=0192f1c6-2222-7000-8000-000000000001")
  await expect(page).toHaveURL(/\/gallery\?categoryId=0192f1c6-2222-7000-8000-000000000001$/)
})

// An address that leads nowhere: the status 404 and a page in the look of the site with the way on.
test("an unknown address answers 404 with the page of the site and the sections", async ({ page }) => {
  const response = await page.goto("/no-such-page")
  expect(response?.status()).toBe(404)
  await expect(page.getByRole("heading", { name: "Страница не найдена", level: 1 })).toBeVisible()
  await expect(page.getByRole("main").getByRole("link", { name: "На главную" })).toHaveAttribute("href", "/")
  await expect(page.getByRole("main").getByRole("link", { name: "Мастера" })).toHaveAttribute("href", "/creators")
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Вход" })).toBeVisible()
})
