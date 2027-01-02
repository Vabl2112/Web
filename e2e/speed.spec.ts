import { randomInt } from "node:crypto"
import { expect, test } from "./support/test"
import { solidPng } from "./support/image"
import { Api, messagingIsOn, newPerson, prepareCreator, publishCreator, registerConfirmed, signIn } from "./support/world"

// What makes the pages fast and is easy to lose without noticing (ADR 0062).
test("a list reads no page nobody asked for, and «Назад» gives back what «Показать ещё» has added and the place", async ({ page }) => {
  const creator = await prepareCreator("long")
  // The search forgives typos, so a word like the one of the last run would find its listings too: every letter is a new one.
  const word = Array.from({ length: 12 }, () => "абвгдежзиклмнопрстуфхцчшэюя"[randomInt(27)]).join("")
  const { items: categories } = await creator.api.ok<{ items: { id: string }[] }>(creator.api.get("/categories"))
  for (let number = 1; number <= 30; number += 1) {
    const listing = { type: "SERVICE", title: `${word} № ${number}`, categoryId: categories[0]!.id, priceFromMinor: number * 10_000, deliveryAvailable: false }
    await creator.api.ok(creator.api.post("/me/listings", listing), 201)
  }
  await publishCreator(creator)
  await creator.api.dispose()

  const pages: string[] = []
  const fonts: string[] = []
  page.on("request", (request) => {
    if (request.url().includes("_rsc=")) pages.push(request.url())
    if (request.resourceType() === "font") fonts.push(request.url())
  })
  await page.goto(`/listings?q=${encodeURIComponent(word)}&sort=PRICE_ASC`)
  const cards = page.getByRole("main").getByRole("article")
  await expect(cards).toHaveCount(24)
  await page.getByRole("link", { name: "Показать ещё" }).click()
  await expect(cards).toHaveCount(30)
  // The new cards stand before the button, so the first of them takes the focus (ADR 0074).
  await expect(cards.nth(24).getByRole("link", { name: `${word} № 25`, exact: true })).toBeFocused()
  const last = page.getByRole("main").getByRole("link", { name: `${word} № 30`, exact: true })
  await last.scrollIntoViewIfNeeded()
  expect(pages, "the links are read on the click").toEqual([])
  // The sign ₽ has a file of its own; the one with all the extended Latin does not come for it. Safari would read the font of the calculator
  // as well, were it the font of the page. Firefox names a file again when it takes it out of its memory, so each counts once.
  expect(fonts.filter((url) => url.includes("rouble")).length).toBeGreaterThan(0)
  expect([...new Set(fonts.filter((url) => !url.includes("rouble")))]).toHaveLength(2)

  const place = await page.evaluate(() => window.scrollY)
  expect(place).toBeGreaterThan(500)
  await last.click()
  await expect(page.getByRole("heading", { level: 1, name: `${word} № 30` })).toBeVisible()
  await page.goBack()
  await expect(cards).toHaveCount(30)
  await expect(last).toBeInViewport()
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - place)).toBeLessThan(5)

  // A link opens the list from its start.
  await last.click()
  await expect(page.getByRole("heading", { level: 1, name: `${word} № 30` })).toBeVisible()
  await page.getByRole("navigation").getByRole("link", { name: "Услуги и товары" }).first().click()
  await expect(cards).toHaveCount(24)
})

test("a move between pages does not ask again who is here and what is switched on", async ({ page }) => {
  const person = newPerson("mover")
  await registerConfirmed(person)
  await signIn(page, person, "/creators")
  await expect(page.getByRole("button", { name: "Меню аккаунта" })).toBeVisible()
  const asked: string[] = []
  page.on("request", (request) => {
    const { pathname } = new URL(request.url())
    if (/\/v1\/(me|meta\/client-versions)$/.test(pathname)) asked.push(pathname)
  })
  const sections = page.getByRole("banner").getByRole("navigation")
  for (const [name, address] of [["Услуги и товары", "/listings"], ["Фотогалерея", "/gallery"], ["Мастера", "/creators"]] as const) {
    await sections.getByRole("link", { name }).first().click()
    await expect(page).toHaveURL(new RegExp(`${address}$`))
    await expect(page.getByRole("button", { name: "Меню аккаунта" })).toBeVisible()
  }
  await page.waitForTimeout(500)
  expect(asked).toEqual([])
})

test("«Назад» gives the feed back as it was left, and reads it anew after following somebody", async ({ page }) => {
  const creator = await prepareCreator("feedback")
  const text = `Пост, к которому возвращаются, ${creator.person.name}`
  const photoMediaIds = [await creator.api.upload(solidPng("back", [79, 47, 143]))]
  const { items: listings } = await creator.api.ok<{ items: { id: string }[] }>(creator.api.get("/me/listings"))
  await creator.api.ok(creator.api.post("/me/posts", { photoMediaIds, text, listingIds: [listings[0]!.id] }), 201)
  await publishCreator(creator)
  await creator.api.dispose()
  const reader = newPerson("feedback-reader")
  await registerConfirmed(reader)
  await signIn(page, reader, "/feed")

  const post = page.getByRole("article", { name: `Пост ${creator.displayName}` })
  await expect(post.getByText(text)).toBeVisible()
  let read = 0
  page.on("request", (request) => {
    const { pathname, searchParams } = new URL(request.url())
    if (pathname.endsWith("/v1/feed") && !searchParams.has("cursor")) read += 1
  })
  // The listing of the post stands under its photo, below the first screen.
  const listing = post.getByRole("link", { name: creator.listingTitle }).first()
  await listing.scrollIntoViewIfNeeded()
  const place = await page.evaluate(() => window.scrollY)
  expect(place).toBeGreaterThan(100)
  await listing.click()
  await expect(page.getByRole("heading", { level: 1, name: creator.listingTitle })).toBeVisible()
  await page.goBack()
  await expect(listing).toBeInViewport()
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - place)).toBeLessThan(5)
  expect(read).toBe(0)

  await post.getByRole("link", { name: creator.displayName }).first().click()
  // The feed has a button of the same name, so the page of the showcase comes first.
  await expect(page.getByRole("heading", { level: 1, name: creator.displayName })).toBeVisible()
  await page.getByRole("button", { name: "Подписаться" }).first().click()
  await expect(page.getByRole("button", { name: "Вы подписаны" }).first()).toBeVisible()
  await page.goBack()
  await expect(post.getByText(text)).toBeVisible()
  await expect(post.getByText("Рекомендация")).toHaveCount(0)
  expect(read).toBe(1)
})

test("a long conversation opens on its newest message, and the earlier ones come above without moving the rest", async ({ page }) => {
  test.skip(!(await messagingIsOn()), "messaging is off in this backend")
  const creator = await prepareCreator("longtalk", { publish: true })
  const person = newPerson("longbuyer")
  await registerConfirmed(person)
  const buyer = await Api.login(person.email, person.password)
  const { id } = await buyer.ok<{ id: string }>(
    buyer.post("/conversations", { creatorId: creator.creatorId, text: "Строка 1.", clientMessageId: crypto.randomUUID() }),
    201,
  )
  // A person sends at most 30 messages a minute, so both sides write.
  for (let number = 2; number <= 59; number += 1) {
    const writer = number % 2 === 0 ? creator.api : buyer
    await writer.ok(writer.post(`/conversations/${id}/messages`, { text: `Строка ${number}.`, clientMessageId: crypto.randomUUID() }), 201)
  }
  await buyer.dispose()

  await signIn(page, person, "/creators")
  await page.getByRole("button", { name: /^Сообщения/ }).first().click()
  const chat = page.getByRole("dialog", { name: "Сообщения" })
  await chat.getByRole("button", { name: new RegExp(creator.displayName) }).click()
  const thread = chat.getByRole("list", { name: "Переписка" })
  await expect(thread.getByText("Строка 59.")).toBeInViewport()
  await expect(thread.getByRole("listitem")).toHaveCount(50)

  const tenth = thread.getByText("Строка 10.")
  await tenth.scrollIntoViewIfNeeded()
  await expect(thread.getByRole("listitem")).toHaveCount(59)
  await expect(tenth).toBeInViewport()
  await expect(thread.getByRole("listitem").first()).toContainText("Строка 1.")
  await expect(chat.getByRole("button", { name: "Показать раньше" })).toHaveCount(0)

  // What comes now is still at the end, and nothing is lost in between.
  await creator.api.ok(creator.api.post(`/conversations/${id}/messages`, { text: "Строка 60.", clientMessageId: crypto.randomUUID() }), 201)
  await creator.api.dispose()
  await expect(thread.getByRole("listitem")).toHaveCount(60, { timeout: 10_000 })
  await expect(thread.getByRole("listitem").last()).toContainText("Строка 60.")
  await expect(tenth).toBeInViewport()
})

test("the code of the chat does not come to a guest, and a part whose code did not come says so", async ({ page }) => {
  test.skip(!(await messagingIsOn()), "messaging is off in this backend")
  const creator = await prepareCreator("light", { publish: true })
  await creator.api.dispose()
  const person = newPerson("light-buyer")
  await registerConfirmed(person)
  const scripts: Promise<string>[] = []
  page.on("response", (response) => {
    // The counter of the statistics is another site and is no part of ours.
    if (response.request().resourceType() === "script" && response.url().includes("/_next/")) scripts.push(response.text().catch(() => ""))
  })
  const chatCame = async () => (await Promise.all(scripts)).some((text) => text.includes("Показать раньше"))

  await page.goto(`/creators/${creator.creatorId}`)
  await expect(page.getByRole("link", { name: "Написать" })).toBeVisible()
  await page.waitForLoadState("networkidle")
  expect(scripts.length).toBeGreaterThan(5)
  expect(await chatCame()).toBe(false)

  await signIn(page, person, `/creators/${creator.creatorId}`)
  await expect.poll(chatCame).toBe(true)

  await page.route("**/_next/static/chunks/**", (route) => route.abort())
  await page.getByRole("button", { name: "Написать" }).click()
  const notice = page.getByRole("alert").filter({ hasText: "Форма сообщения не открылась." })
  await expect(notice).toBeVisible()
  await page.unroute("**/_next/static/chunks/**")
  // The reload opens the form that was asked for: the person does not look for the button again (ADR 0087).
  await notice.getByRole("button", { name: "Обновить страницу" }).click()
  await expect(page.getByRole("dialog").getByLabel("Напишите сообщение")).toBeVisible()
})
