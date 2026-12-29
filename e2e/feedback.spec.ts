import { randomUUID } from "node:crypto"
import { expect, test } from "./support/test"
import { ADMIN, Api, adminApi, messagingIsOn, newPerson, ordersAreOn, prepareCreator, registerConfirmed, signIn } from "./support/world"

// AC-47, AC-48 and AC-49 in the part of the web client: the stars and the feedback, the mark "Проверен", the order by rating.
test("a person leaves feedback after the creator has answered, the stars show on the page and the list, and an administrator sets the mark (AC-47, AC-48, AC-49)", async ({
  page,
  browser,
}) => {
  test.skip(!(await messagingIsOn()), "feedback needs a conversation, and messaging is off in this backend")
  await (await adminApi()).dispose()
  const creator = await prepareCreator("stars", { publish: true })
  const buyer = newPerson("buyer")
  await registerConfirmed(buyer)
  const buyerApi = await Api.login(buyer.email, buyer.password)
  const orders = await ordersAreOn()

  // Without a conversation (with orders on, without an accepted order: ADR 0029) there is no form, only the way to get one.
  await signIn(page, buyer, `/creators/${creator.creatorId}`)
  await page.getByRole("tab", { name: "Отзывы" }).click()
  await expect(page.getByText("Пока нет отзывов.")).toBeVisible()
  await expect(page.getByText(orders ? /Оставить отзыв можно после заказа/ : /Оставить отзыв можно после переписки с мастером/)).toBeVisible()

  if (orders) {
    // The buyer orders and agrees to the price of the master (through the API); then the form is there.
    const order = await buyerApi.ok<{ id: string }>(buyerApi.post("/orders", { creatorId: creator.creatorId, text: "Кружку, пожалуйста." }), 201)
    await creator.api.ok(creator.api.post(`/orders/${order.id}/accept`, { priceMinor: 250000 }))
    await buyerApi.ok(buyerApi.post(`/orders/${order.id}/accept`))
  } else {
    // The buyer writes and the creator answers (through the API); then the form is there.
    const conversation = await buyerApi.ok<{ id: string }>(
      buyerApi.post("/conversations", { creatorId: creator.creatorId, text: "Здравствуйте!", clientMessageId: randomUUID() }),
    )
    await creator.api.ok(creator.api.post(`/conversations/${conversation.id}/messages`, { text: "Добрый день!", clientMessageId: randomUUID() }))
  }
  await page.reload()
  await page.getByRole("tab", { name: "Отзывы" }).click()
  await page.getByRole("button", { name: "Оценка 5 из 5" }).click()
  await page.getByLabel("Текст отзыва (необязательно)").fill("Быстро ответил и всё сделал.")
  await page.getByRole("button", { name: "Отправить отзыв" }).click()
  await expect(page.getByText("Ваш отзыв")).toBeVisible()
  await expect(page.getByText("(1 отзыв)")).toBeVisible()
  await expect(page.getByRole("tab", { name: "Отзывы (1)" })).toBeVisible()
  // The person's own feedback stands in its card only, not again in the list, and a list that has only that one is not "empty".
  await expect(page.getByText("Быстро ответил и всё сделал.")).toHaveCount(1)
  await expect(page.getByText("Пока нет отзывов.")).toHaveCount(0)

  // A guest sees the stars on the card, in the list ordered by rating, and the feedback of the tab.
  const guest = await browser.newPage()
  // Among those of a like name: a database that has seen many runs has a whole page of masters with more stars.
  await guest.goto(`/creators?sort=RATING&q=${encodeURIComponent(creator.displayName)}`)
  await expect(guest.getByRole("combobox", { name: "Порядок мастеров" })).toContainText("По рейтингу")
  const card = guest.getByRole("article").filter({ hasText: creator.displayName })
  await expect(card).toContainText("(1 отзыв)")
  await guest.goto(`/creators/${creator.creatorId}`)
  await guest.getByRole("tab", { name: /^Отзывы/ }).click()
  await expect(guest.getByText("Быстро ответил и всё сделал.")).toBeVisible()
  await expect(guest.getByText("Проверен")).toHaveCount(0)

  // The creator gives the year they started in the cabinet; the showcase shows the experience (AC-48).
  const creatorPage = await browser.newPage()
  await signIn(creatorPage, creator.person, "/cabinet/profile")
  await creatorPage.getByLabel("Год начала работы").fill("2016")
  await creatorPage.getByRole("button", { name: "Сохранить" }).click()
  await expect(creatorPage.getByText("Сохранено.")).toBeVisible()
  await guest.reload()
  await expect(guest.getByText(/Опыт \d+ (год|года|лет)/)).toBeVisible()
  await creatorPage.getByLabel("Год начала работы").fill("2999")
  await creatorPage.getByRole("button", { name: "Сохранить" }).click()
  await expect(creatorPage.getByText("Год от 1950 до")).toBeVisible()
  await creatorPage.close()

  // An administrator sets the mark; it shows to the guest at once.
  const adminPage = await browser.newPage()
  await signIn(adminPage, ADMIN, `/admin/moderation/${creator.creatorId}`)
  await adminPage.getByRole("button", { name: "Ещё" }).click()
  await adminPage.getByRole("menuitem", { name: "Отметить как проверенного" }).click()
  await expect(adminPage.getByText("Проверен", { exact: true }).first()).toBeVisible()
  await guest.reload()
  // The cards of the closed section «Услуги и товары» are in the HTML too and have the same mark.
  await expect(guest.getByText("Проверен").filter({ visible: true })).toBeVisible()

  // The author deletes the feedback, and the stars go with it.
  await page.getByRole("button", { name: "Удалить мой отзыв" }).click()
  await page.getByRole("button", { name: "Да, удалить" }).click()
  await expect(page.getByText("Оставить отзыв", { exact: true })).toBeVisible()
  // The tab says there is none; the header has no line about it (ADR 0038).
  await expect(page.getByText("Пока нет отзывов.", { exact: true })).toBeVisible()
  await expect(page.getByText("Пока нет отзывов", { exact: true })).toHaveCount(0)
  await buyerApi.dispose()
  await guest.close()
  await adminPage.close()
})

test("a master answers a feedback and complains about it, an administrator sees the orders of the two and removes it (AC-47, AC-77, ADR 0063)", async ({ page, browser }) => {
  test.skip(!(await ordersAreOn()), "orders are off in this backend")
  await (await adminApi()).dispose()
  const creator = await prepareCreator("answers", { publish: true })
  const buyer = newPerson("unhappy")
  await registerConfirmed(buyer)
  const buyerApi = await Api.login(buyer.email, buyer.password)
  const order = await buyerApi.ok<{ id: string }>(buyerApi.post("/orders", { creatorId: creator.creatorId, text: "Кружку к празднику." }), 201)
  await creator.api.ok(creator.api.post(`/orders/${order.id}/accept`, { priceMinor: 250000 }))
  await buyerApi.ok(buyerApi.post(`/orders/${order.id}/accept`))
  await creator.api.ok(creator.api.post(`/orders/${order.id}/cancel`, { reason: "Кончилась глина." }))
  await buyerApi.ok(buyerApi.post(`/creators/${creator.creatorId}/feedback`, { rating: 1, text: "Заказывайте лучше у меня." }), 201)

  // The address of the mail opens the tab; the master answers, and everybody sees the answer.
  await signIn(page, creator.person, `/creators/${creator.creatorId}#feedback`)
  const item = page.getByRole("listitem").filter({ hasText: "Заказывайте лучше у меня." })
  await item.getByRole("button", { name: "Ответить" }).click()
  await item.getByRole("button", { name: "Опубликовать ответ" }).click()
  await expect(item.getByText("Напишите ответ.")).toBeVisible()
  await item.getByLabel("Ваш ответ, его увидят все").fill("Глина приехала, напишите нам.")
  await item.getByRole("button", { name: "Опубликовать ответ" }).click()
  await expect(item).toContainText("Ответ мастера")
  await expect(item.getByRole("button", { name: "Изменить ответ" })).toBeVisible()
  const guest = await browser.newPage()
  await guest.goto(`/creators/${creator.creatorId}#feedback`)
  await expect(guest.getByText("Глина приехала, напишите нам.")).toBeVisible()
  await expect(guest.getByRole("button", { name: /ответ/i })).toHaveCount(0)

  await item.getByRole("button", { name: "Пожаловаться" }).click()
  await page.getByRole("radio", { name: "Спам или реклама" }).click()
  await page.getByRole("button", { name: "Отправить жалобу" }).click()
  await expect(page.getByText("Спасибо, жалоба отправлена.", { exact: false })).toBeVisible()

  // The administrator reads the feedback and what the two have ordered, not their messages, and removes the feedback.
  const admin = await browser.newPage()
  await signIn(admin, ADMIN, "/admin/complaints")
  const complaint = admin.getByRole("listitem").filter({ hasText: creator.person.email })
  await expect(complaint).toContainText("Заказывайте лучше у меня.")
  await complaint.getByRole("button", { name: "Заказы этих двоих: 1" }).click()
  const orders = complaint.getByRole("list", { name: "Заказы этих двоих" })
  await expect(orders).toContainText("Кружку к празднику.")
  await expect(orders).toContainText("Отменён мастером. Причина: Кончилась глина.")
  await expect(orders).toContainText(`Покупатель: ${buyer.name}`)
  await complaint.getByRole("button", { name: "Удалить отзыв" }).click()
  await admin.getByRole("button", { name: "Да, удалить" }).click()
  await expect(complaint).not.toContainText("Заказывайте лучше у меня.")
  // The complaint is closed as well: left open, the ones of every run would fill the first page of the queue.
  await complaint.getByRole("button", { name: "Меры приняты" }).click()
  await admin.getByRole("button", { name: "Закрыть жалобу" }).click()
  await expect(complaint).toHaveCount(0)
  await guest.reload()
  await expect(guest.getByText("Пока нет отзывов.")).toBeVisible()
  await buyerApi.dispose()
})
