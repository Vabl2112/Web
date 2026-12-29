import { devices } from "@playwright/test"
import { PushService, SHOWN_KEY } from "./support/push"
import { type Page, expect, test } from "./support/test"
import { Api, newPerson, prepareCreator, pushIsOn, registerConfirmed, signIn } from "./support/world"

// ADR 0070 of egg-backend: the notifications on a device. The backend sends to a push service of the spec, which reads them as a browser does.
const service = new PushService()

test.beforeAll(() => service.start())
test.afterAll(() => service.stop())

test.beforeEach(async () => test.skip(!(await pushIsOn()), "the notifications are off in this backend"))

const settingsOf = (page: Page) => page.getByRole("region", { name: "Уведомления на это устройство" })
const switchOf = (page: Page) => settingsOf(page).getByRole("switch", { name: "Показывать уведомления" })

/**
 * The real worker of Chromium gets [message] as if it had come through the push service; returns what it shows. A browser without a window
 * shows no notifications at all, so the last step, the call of the browser, is written down instead.
 */
async function shownByWorker(page: Page, message: string) {
  const worker = page.context().serviceWorkers()[0]!
  await worker.evaluate(() => {
    const scope = globalThis as unknown as { shown: unknown[]; registration: ServiceWorkerRegistration }
    scope.shown = []
    scope.registration.showNotification = async (title, options) => void scope.shown.push({ title, ...options })
  })
  const session = await page.context().newCDPSession(page)
  const registered = new Promise<string>((resolve) => {
    session.on("ServiceWorker.workerRegistrationUpdated", ({ registrations }) => registrations[0] && resolve(registrations[0].registrationId))
  })
  await session.send("ServiceWorker.enable")
  await session.send("ServiceWorker.deliverPushMessage", { origin: new URL(page.url()).origin, registrationId: await registered, data: message })
  const shown = () => worker.evaluate(() => (globalThis as unknown as { shown: { title: string; data: unknown }[] }).shown)
  await expect.poll(async () => (await shown()).length).toBeGreaterThan(0)
  return shown()
}

test("[AC-83] a master switches the notifications on, gets the first one and one about a message, keeps them after a new login, and switches them off", async ({
  browser,
  browserName,
}) => {
  const creator = await prepareCreator("push-master", { publish: true })
  const buyer = newPerson("push-buyer")
  await registerConfirmed(buyer)
  const api = await Api.login(buyer.email, buyer.password)

  const context = await browser.newContext()
  const device = await service.connect(context)
  const page = await context.newPage()
  await signIn(page, creator.person, "/cabinet/account")
  await expect(switchOf(page)).not.toBeChecked()
  await switchOf(page).click()
  await expect(switchOf(page)).toBeChecked()
  await expect(settingsOf(page).getByText("Первое уведомление уже отправлено", { exact: false })).toBeVisible()
  const first = await device.notice("greeting")
  expect(first.title).toBe("Уведомления включены")
  if (browserName === "chromium") {
    expect(await shownByWorker(page, device.messages[0]!)).toEqual([
      expect.objectContaining({ title: "Уведомления включены", tag: "greeting", data: { page: "/cabinet/account" } }),
    ])
  }

  const words = { creatorId: creator.creatorId, text: "Секретный узор на кружке", clientMessageId: crypto.randomUUID() }
  const conversation = await api.ok<{ id: string }>(api.post("/conversations", words))
  const notice = await device.notice(`chat-${conversation.id}`)
  expect(notice).toMatchObject({ title: buyer.name, body: "Новое сообщение" })
  expect(new URL(notice.navigate).pathname).toBe(`/cabinet/messages/${conversation.id}`)
  expect(device.messages.join()).not.toContain("Секретный")

  // The end of the session ends the subscription; the same person gets it back with the next login, without a question.
  const before = device.messages.length
  await page.evaluate(([key, tag]) => localStorage.setItem(key!, JSON.stringify(["greeting", tag])), [SHOWN_KEY, notice.tag])
  await page.getByRole("button", { name: "Меню аккаунта" }).click()
  await page.getByRole("menuitem", { name: "Выйти" }).click()
  await expect(page.getByRole("link", { name: "Войти" }).first()).toBeVisible()
  // ADR 0071: the notices on the screen name the people the master deals with, and the next one at the computer must not read them.
  expect(await page.evaluate((key) => localStorage.getItem(key), SHOWN_KEY)).toBe("[]")
  const renewed = page.waitForResponse((response) => response.url().endsWith("/v1/me/push-subscription") && response.status() === 204)
  await signIn(page, creator.person, "/cabinet/account")
  await renewed
  await expect(switchOf(page)).toBeChecked()
  await api.ok(api.post(`/conversations/${conversation.id}/messages`, { text: "И ещё один", clientMessageId: crypto.randomUUID() }))
  await expect.poll(() => device.messages.length, { timeout: 25_000 }).toBe(before + 1)

  await switchOf(page).click()
  await expect(switchOf(page)).not.toBeChecked()
  await page.reload()
  await expect(switchOf(page)).not.toBeChecked()
  await api.dispose()
})

test("[AC-83] the line under one's own message offers the notifications, and closed once it never comes back", async ({ browser }) => {
  const creator = await prepareCreator("push-answer", { publish: true })
  const buyer = newPerson("push-writer")
  await registerConfirmed(buyer)
  const api = await Api.login(buyer.email, buyer.password)
  const words = { creatorId: creator.creatorId, text: "Здравствуйте!", clientMessageId: crypto.randomUUID() }
  const conversation = await api.ok<{ id: string }>(api.post("/conversations", words))
  await api.dispose()
  const chatOf = (page: Page) => page.getByRole("region", { name: "Уведомления", exact: true })

  const context = await browser.newContext()
  const device = await service.connect(context)
  const page = await context.newPage()
  await signIn(page, buyer, `/messages/${conversation.id}`)
  await expect(chatOf(page)).toContainText("Сообщить, когда ответят?")
  await chatOf(page).getByRole("button", { name: "Сообщить" }).click()
  await expect(page.getByText("Готово, уведомление придёт на это устройство.")).toBeVisible()
  await device.notice("greeting")
  await creator.api.ok(creator.api.post(`/conversations/${conversation.id}/messages`, { text: "Добрый день!", clientMessageId: crypto.randomUUID() }))
  await expect(page.getByRole("list", { name: "Переписка" }).getByText("Добрый день!")).toBeVisible()
  await expect(page.getByText("Готово, уведомление придёт на это устройство.")).toHaveCount(0)

  const other = await browser.newContext()
  await service.connect(other)
  const quiet = await other.newPage()
  await signIn(quiet, buyer, `/messages/${conversation.id}`)
  await quiet.getByRole("textbox", { name: "Сообщение" }).fill("Спасибо!")
  await quiet.getByRole("button", { name: "Отправить" }).click()
  await chatOf(quiet).getByRole("button", { name: "Больше не предлагать" }).click()
  await expect(chatOf(quiet)).toHaveCount(0)
  await quiet.goto(`/messages/${conversation.id}`)
  await expect(quiet.getByRole("list", { name: "Переписка" }).getByText("Спасибо!")).toBeVisible()
  await expect(chatOf(quiet)).toHaveCount(0)
})

test("an iPhone is told to put the site on the home screen first", async ({ browser }) => {
  const buyer = newPerson("push-iphone")
  await registerConfirmed(buyer)
  const context = await browser.newContext({ userAgent: devices["iPhone 15"].userAgent })
  await context.addInitScript(() => {
    Reflect.deleteProperty(window, "PushManager")
  })
  const page = await context.newPage()
  await signIn(page, buyer, "/cabinet/account")
  await expect(settingsOf(page)).toContainText("выберите «На экран „Домой“»")
  await expect(switchOf(page)).toHaveCount(0)
  await expect(page.getByRole("region", { name: "Уведомления на почту" })).toBeVisible()
})
