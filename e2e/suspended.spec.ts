import { randomUUID } from "node:crypto"
import { waitForMail } from "./support/mail"
import { expect, test } from "./support/test"
import { ADMIN, adminApi, Api, newPerson, ordersAreOn, prepareCreator, registerConfirmed, signIn } from "./support/world"

// ADR 0083: somebody the administration has suspended cannot sign in, so nobody is told to wait for them, and the login page is where
// they learn what has happened and whom to write to.
test("an order and a conversation with a suspended master say that no answer will come, and the master can write to the team", async ({ page, browser }) => {
  test.skip(!(await ordersAreOn()), "orders are off in this backend")
  const creator = await prepareCreator("banned", { publish: true })
  const buyer = newPerson("waits")
  await registerConfirmed(buyer)
  const buyerApi = await Api.login(buyer.email, buyer.password)
  const order = await buyerApi.ok<{ id: string; conversationId: string }>(
    buyerApi.post("/orders", { creatorId: creator.creatorId, text: "Две кружки в синей глазури." }),
    201,
  )
  const { id: masterId } = await creator.api.ok<{ id: string }>(creator.api.get("/me"))
  const admin = await adminApi()
  await admin.ok(admin.post(`/admin/users/${masterId}/suspend`, { reason: "Жалобы покупателей." }))

  await signIn(page, buyer, `/cabinet/orders/${order.id}`)
  await expect(page.getByText("Аккаунт мастера приостановлен администрацией, поэтому ответа сейчас не будет.", { exact: false })).toBeVisible()
  await expect(page.getByText("Ждёт ответа мастера", { exact: false })).toHaveCount(0)
  await page.getByRole("button", { name: "Открыть переписку" }).click()
  const chat = page.getByRole("dialog", { name: "Сообщения" })
  await expect(chat.getByText("Аккаунт собеседника приостановлен администрацией.", { exact: false })).toBeVisible()
  // The suspension may be lifted, so a message still can be left.
  await expect(chat.getByLabel("Напишите сообщение")).toBeEnabled()

  const master = await (await browser.newContext()).newPage()
  await master.goto("/login")
  await master.getByLabel("Почта").fill(creator.person.email)
  await master.getByLabel("Пароль", { exact: true }).fill(creator.person.password)
  await master.getByRole("button", { name: "Войти" }).click()
  await expect(master.getByText("Аккаунт приостановлен. Причину мы написали в письме на эту почту.")).toBeVisible()
  await master.getByRole("button", { name: "Написать команде сайта" }).click()
  const letter = master.getByRole("dialog", { name: "Написать команде" })
  const id = randomUUID()
  await letter.getByLabel("Сообщение").fill(`Почему меня приостановили? ${id}`)
  await letter.getByLabel("Почта для ответа").fill(creator.person.email)
  await letter.getByRole("button", { name: "Отправить" }).click()
  await expect(letter.getByText("Спасибо! Мы прочитаем каждое сообщение.")).toBeVisible()
  // A letter is told from the feedback about the beta by its subject.
  const seen = new Set<string>()
  let mail = await waitForMail(ADMIN.email, /Письмо команде EGG/)
  while (!mail.text.includes(id)) {
    seen.add(mail.id)
    mail = await waitForMail(ADMIN.email, /Письмо команде EGG/, seen)
  }
  expect(mail.text).toContain(creator.person.email)

  // Lifted, the order waits for the master as before.
  await admin.ok(admin.post(`/admin/users/${masterId}/unsuspend`))
  await page.goto(`/cabinet/orders/${order.id}`)
  await expect(page.getByText("Ждёт ответа мастера", { exact: false })).toBeVisible()
  await master.context().close()
  await Promise.all([admin.dispose(), buyerApi.dispose(), creator.api.dispose()])
})

test("a master whose showcase is hidden is not told that orders come, and the buyer learns why the showcase is gone", async ({ page, browser }) => {
  test.skip(!(await ordersAreOn()), "orders are off in this backend")
  const creator = await prepareCreator("hidden", { publish: true })
  const buyer = newPerson("knows")
  await registerConfirmed(buyer)
  const buyerApi = await Api.login(buyer.email, buyer.password)
  const order = await buyerApi.ok<{ id: string }>(buyerApi.post("/orders", { creatorId: creator.creatorId, text: "Ваза." }), 201)
  const admin = await adminApi()
  await admin.ok(admin.post(`/admin/creators/${creator.creatorId}/suspend`, { reason: "Чужие фото." }))

  await signIn(page, creator.person, "/cabinet")
  await expect(page.getByText("Причина: Чужие фото.", { exact: false })).toBeVisible()
  await expect(page.getByText("Вы принимаете заказы", { exact: false })).toHaveCount(0)

  const buyerPage = await (await browser.newContext()).newPage()
  await signIn(buyerPage, buyer, `/cabinet/orders/${order.id}`)
  await expect(buyerPage.getByText("Витрина мастера сейчас скрыта администрацией. Отвечать по заказу и в переписке мастер может.")).toBeVisible()
  await expect(buyerPage.getByText("Ждёт ответа мастера", { exact: false })).toBeVisible()
  await buyerPage.context().close()
  await Promise.all([admin.dispose(), buyerApi.dispose(), creator.api.dispose()])
})
