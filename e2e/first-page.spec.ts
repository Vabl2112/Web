import { randomUUID } from "node:crypto"
import { solidPng } from "./support/image"
import { expect, type Page, test } from "./support/test"
import { Api, messagingIsOn, newPerson, prepareCreator, publishCreator, registerConfirmed, signIn } from "./support/world"

// The pages a signed-in person opens first come with their data in them, not after the scripts have asked for it (ADR 0086).

/** What the browser itself asks the API for from now on. */
function watchReads(page: Page): string[] {
  const asked: string[] = []
  page.on("request", (request) => {
    const { pathname, searchParams } = new URL(request.url())
    if (pathname.startsWith("/api/v1/") && !searchParams.has("cursor")) asked.push(pathname.slice("/api/v1".length))
  })
  return asked
}

/** The page as the server sends it to this browser, before any script runs. */
async function sentPage(page: Page, path: string): Promise<string> {
  return (await page.request.get(path, { headers: { "sec-fetch-dest": "document" } })).text()
}

test("the feed of a buyer comes with the page, for the city they have chosen, and is read anew when it is opened again", async ({ page }) => {
  const creator = await prepareCreator("firstfeed")
  const text = `Пост, который виден сразу, ${creator.person.name}`
  await creator.api.ok(creator.api.post("/me/posts", { photoMediaIds: [await creator.api.upload(solidPng("first", [47, 111, 79]))], text, listingIds: [] }), 201)
  await publishCreator(creator)
  await creator.api.dispose()
  const buyer = newPerson("firstbuyer")
  await registerConfirmed(buyer)
  await signIn(page, buyer, "/cabinet/account")

  for (const path of ["/feed", "/"]) {
    expect(await sentPage(page, path), path).toContain(text)
    const asked = watchReads(page)
    await page.goto(path)
    await expect(page.getByRole("article").filter({ hasText: text })).toBeVisible()
    await page.waitForLoadState("networkidle")
    expect(asked, path).toContain("/me")
    expect(asked, path).not.toContain("/feed")
  }

  // The city is known to the server as well, so neither the header nor the feed changes before one's eyes.
  await page.getByRole("button", { name: "Все города, выбрать город" }).click()
  const choice = page.getByRole("dialog", { name: "Выбор города" })
  await choice.getByPlaceholder("Начните вводить название").fill("Казань")
  await choice.getByRole("button", { name: /^Казань/ }).first().click()
  await expect(page.getByRole("button", { name: "Казань, выбрать город" })).toBeVisible()
  expect(await sentPage(page, "/gallery")).toContain("Казань, выбрать город")
  let asked = watchReads(page)
  await page.goto("/feed")
  await expect(page.getByRole("button", { name: "Казань, выбрать город" })).toBeVisible()
  await page.waitForLoadState("networkidle")
  expect(asked).not.toContain("/feed")

  // What came with the page was good for that opening only (ADR 0025).
  await page.getByRole("banner").getByRole("link", { name: "Фотогалерея" }).click()
  await expect(page).toHaveURL(/\/gallery$/)
  asked = watchReads(page)
  await page.getByRole("banner").getByRole("link", { name: "Лента" }).click()
  await expect(page.getByRole("article").first()).toBeVisible()
  expect(asked).toContain("/feed")

  await page.getByRole("button", { name: "Казань, выбрать город" }).click()
  await page.getByRole("button", { name: "Показать все города" }).click()
  await expect(page.getByRole("button", { name: "Все города, выбрать город" })).toBeVisible()
  expect(await sentPage(page, "/gallery")).not.toContain("Казань, выбрать город")
})

test("the feed that came with the page is gone for the next person in the same tab", async ({ page }) => {
  const creator = await prepareCreator("firstshared")
  const text = `Пост для одного человека, ${creator.person.name}`
  await creator.api.ok(creator.api.post("/me/posts", { photoMediaIds: [await creator.api.upload(solidPng("shared", [111, 47, 79]))], text, listingIds: [] }), 201)
  await publishCreator(creator)
  await creator.api.dispose()
  const [first, next] = [newPerson("firstone"), newPerson("nextone")]
  await registerConfirmed(first)
  await registerConfirmed(next)
  await signIn(page, first, "/cabinet/account")
  await page.goto("/feed")
  await expect(page.getByText(text)).toBeVisible()

  // The session ends without a word to the tab, and the next person signs in by moves inside of it, with no load.
  await page.getByRole("banner").getByRole("link", { name: "Фотогалерея" }).click()
  await expect(page).toHaveURL(/\/gallery$/)
  await page.context().clearCookies()
  await page.evaluate(() => {
    ;(window as unknown as { sameTab: boolean }).sameTab = true
    window.dispatchEvent(new CustomEvent("egg:offer-login", { detail: { reading: true } }))
  })
  await page.getByRole("link", { name: "Войти", exact: true }).last().click()
  await page.getByLabel("Почта").fill(next.email)
  await page.getByLabel("Пароль", { exact: true }).fill(next.password)
  await page.getByRole("button", { name: "Войти", exact: true }).click()
  await page.waitForURL((url) => url.pathname !== "/login")

  // No answer for this person: whatever shows now would be what is left of the other one.
  await page.route("**/v1/feed?*", (route) => route.abort())
  await page.getByRole("banner").getByRole("link", { name: "Лента" }).click()
  await expect(page).toHaveURL(/\/feed$/)
  await expect(page.getByRole("button", { name: "Повторить" })).toBeVisible()
  await expect(page.getByText(text)).toHaveCount(0)
  expect(await page.evaluate(() => (window as unknown as { sameTab?: boolean }).sameTab), "the tab was not loaded anew").toBe(true)
})

test("the server sends a master from the front page to the own showcase, and a session that is over gets the page of a guest", async ({ page }) => {
  const creator = await prepareCreator("firstmaster", { publish: true })
  await signIn(page, creator.person, "/gallery")
  const answer = await page.request.get("/", { headers: { "sec-fetch-dest": "document" }, maxRedirects: 0 })
  expect(answer.status()).toBe(307)
  expect(answer.headers().location).toBe(`/creators/${creator.creatorId}`)

  // Ended elsewhere: the browser still has the cookies, and they open nothing.
  const { cookies } = await page.context().storageState()
  await creator.api.ok(page.request.post("/api/v1/auth/logout", { headers: { "X-EGG-Client": "web/1" } }), 204)
  await page.context().addCookies(cookies)
  expect(await sentPage(page, "/")).not.toContain(creator.displayName)
  await page.goto("/")
  await expect(page.getByRole("heading", { name: "Найди своего мастера", level: 1 })).toBeVisible()
  await creator.api.dispose()
})

test("the link of a letter opens the conversation without asking about it first", async ({ page }) => {
  test.skip(!(await messagingIsOn()), "the messages are off on this stand")
  const creator = await prepareCreator("firstletter", { publish: true })
  const buyer = newPerson("letterbuyer")
  await registerConfirmed(buyer)
  const api = await Api.login(buyer.email, buyer.password)
  await api.ok(api.post("/conversations", { creatorId: creator.creatorId, text: "Здравствуйте, это письмо", clientMessageId: randomUUID() }))
  const { items } = await api.ok<{ items: { id: string }[] }>(api.get("/conversations"))
  await api.dispose()
  await creator.api.dispose()
  await signIn(page, buyer, "/gallery")

  await page.goto(`/messages/${items[0]!.id}`)
  const chat = page.getByRole("dialog", { name: "Сообщения" })
  await expect(chat.getByText("Здравствуйте, это письмо").last()).toBeVisible()
  await expect(page).toHaveURL(/\/$/)
})
