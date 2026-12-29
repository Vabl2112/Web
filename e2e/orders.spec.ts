import { randomUUID } from "node:crypto"
import { expect, test } from "./support/test"
import { solidPng } from "./support/image"
import { Api, newPerson, ordersAreOn, prepareCreator, publishCreator, registerConfirmed, signIn } from "./support/world"

// ADR 0029 in the part of the web client: a buyer orders a listing, the master names the price, the buyer agrees (ADR 0063), the master
// marks it ready, the buyer confirms. Two browsers, as two people.
test("a buyer orders a listing, the master names a price, the buyer agrees, the master rates the buyer and marks it ready, the buyer confirms (ADR 0029, ADR 0063)", async ({ browser }) => {
  test.skip(!(await ordersAreOn()), "orders are off in this backend")
  const creator = await prepareCreator("seller", { publish: true })
  const buyer = newPerson("orderer")
  await registerConfirmed(buyer)
  const listings = (await (await creator.api.get(`/creators/${creator.creatorId}/listings`)).json()) as { items: { id: string }[] }
  const listingId = listings.items[0]!.id

  // The buyer orders from the page of the listing; the hints of the deal are on the form; the conversation opens with the order in it.
  const buyerPage = await (await browser.newContext()).newPage()
  await signIn(buyerPage, buyer, `/listings/${listingId}`)
  await buyerPage.getByRole("button", { name: "Заказать" }).click()
  const form = buyerPage.getByRole("dialog", { name: "Заказать у мастера" })
  await expect(form.getByText("платформа деньги не принимает", { exact: false })).toBeVisible()
  await form.getByRole("button", { name: "Отправить запрос" }).click()
  await expect(form.getByText("Опишите, что нужно сделать.")).toBeVisible()
  await form.getByLabel("Что нужно сделать").fill("Две кружки в синей глазури.")
  await form.getByRole("button", { name: "Отправить запрос" }).click()
  const chat = buyerPage.getByRole("dialog", { name: "Сообщения" })
  await expect(chat.getByRole("region", { name: "Заказы" })).toContainText("Ждёт ответа другой стороны")
  await expect(chat.getByRole("list", { name: "Переписка" }).getByText("Две кружки в синей глазури.", { exact: false })).toBeVisible()

  // The master finds it in the cabinet and names a price; the order waits for the buyer now.
  const creatorPage = await (await browser.newContext()).newPage()
  await signIn(creatorPage, creator.person, "/cabinet/orders")
  const order = creatorPage.getByRole("article").filter({ hasText: buyer.name })
  await expect(order).toContainText("Ждёт вашего ответа")
  await order.getByRole("button", { name: "Назвать цену" }).click()
  const answer = creatorPage.getByRole("dialog", { name: "Назвать цену" })
  // A ready product begins with the price the buyer has seen; the master names another one, so the buyer has the last word.
  await expect(answer.getByLabel("Цена, ₽")).toHaveValue("2500")
  await expect(answer).toContainText("По этой цене заказ сразу пойдёт в работу")
  await answer.getByLabel("Цена, ₽").fill("")
  await answer.getByRole("button", { name: "Назвать цену" }).click()
  await expect(answer.getByText("Укажите цену.")).toBeVisible()
  await answer.getByLabel("Цена, ₽").fill("3500")
  await answer.getByRole("button", { name: "Назвать цену" }).click()
  await expect(order).toContainText("Ждёт согласия покупателя")

  // The buyer sees the price where the conversation is and agrees; the master sees the order in work.
  await buyerPage.goto("/cabinet/orders")
  const waiting = buyerPage.getByRole("article").filter({ hasText: creator.displayName })
  await expect(waiting).toContainText("Мастер назвал цену. Ждёт вашего согласия")
  await expect(waiting).toContainText(/3[\s  ]500/)
  await expect(waiting.getByRole("button", { name: "Отказаться" })).toBeVisible()
  await waiting.getByRole("button", { name: "Согласен" }).click()
  await expect(waiting).toContainText("В работе")
  await creatorPage.reload()
  await expect(order).toContainText("В работе")
  await expect(order).toContainText(/3[\s  ]500/)
  // Only the master rates the buyer, once the order is accepted (ADR 0029).
  await expect(order).toContainText("Оценок покупателя пока нет")
  // A press on a star only chooses it: the rating is saved by its own button (ADR 0061).
  await order.getByRole("button", { name: "Оценить покупателя на 4 из 5" }).click()
  await order.getByRole("button", { name: "Сохранить оценку" }).click()
  await expect(order.getByRole("button", { name: "Убрать оценку" })).toBeVisible()
  await expect(order).toContainText("Оценка покупателя: 4,0 · 1 оценка")
  await order.getByRole("button", { name: "Готово" }).click()
  await creatorPage.getByRole("dialog", { name: "Работа готова?" }).getByRole("button", { name: "Готово" }).click()
  await expect(order).toContainText("Готов")

  // The buyer confirms on the card of the order; it moves to the closed ones with its history.
  await buyerPage.goto("/cabinet/orders")
  const mine = buyerPage.getByRole("article").filter({ hasText: creator.displayName })
  await mine.getByRole("link").first().click()
  await expect(buyerPage).toHaveURL(/\/cabinet\/orders\/[0-9a-f-]+$/)
  await buyerPage.getByRole("button", { name: "Получил" }).click()
  await buyerPage.getByRole("dialog", { name: "Всё получили?" }).getByRole("button", { name: "Получил" }).click()
  await expect(buyerPage.getByText("Получен").first()).toBeVisible()
  // A finished order is no request any more (ADR 0078).
  await expect(buyerPage.getByRole("heading", { name: "Заказ", exact: true })).toBeVisible()
  await expect(buyerPage.getByRole("region", { name: "История заказа" })).toContainText("Покупатель согласился, заказ в работе")
  await expect(buyerPage.getByText(/Оценк[аи] покупател/)).toHaveCount(0)

  // Right there the buyer rates the master and orders again with the same words (ADR 0064).
  const after = buyerPage.getByRole("region", { name: "После заказа" })
  await expect(after.getByRole("heading", { name: "Оцените мастера" })).toBeVisible()
  await after.getByRole("button", { name: "Оценка 5 из 5" }).click()
  await after.getByRole("button", { name: "Отправить отзыв" }).click()
  await expect(after).toContainText("Ваша оценка мастера")
  await after.getByRole("button", { name: "Заказать снова" }).click()
  // At this price the order goes to work at once, so the buyer sees it first (ADR 0068).
  await expect(form).toContainText(/Если мастер подтвердит цену витрины, 2[\s\u00a0\u202f]500/)
  await expect(form.getByLabel("Что нужно сделать")).toHaveValue("Две кружки в синей глазури.")
  await form.getByRole("button", { name: "Отправить запрос" }).click()
  await expect(chat.getByRole("region", { name: "Заказы" })).toContainText("Ждёт ответа другой стороны")

  await buyerPage.goto("/cabinet/orders?state=CLOSED")
  await expect(buyerPage.getByRole("article").filter({ hasText: creator.displayName })).toContainText("Получен")
})

// From the list the step leads to the page of the order: the finished order leaves the list, and the rating is asked for on its page.
test("«Получил» in the list opens the order; an order of a removed listing is made again without it (ADR 0064)", async ({ browser }) => {
  test.skip(!(await ordersAreOn()), "orders are off in this backend")
  const creator = await prepareCreator("again")
  const buyer = newPerson("again-buyer")
  await registerConfirmed(buyer)
  const buyerApi = await Api.login(buyer.email, buyer.password)
  // A second listing, so that the showcase keeps its minimum without it.
  const { items } = await creator.api.ok<{ items: { category: { id: string } }[] }>(creator.api.get("/me/listings"))
  const vase = { type: "MADE_TO_ORDER", leadTimeDays: 7, title: "Ваза", description: "По эскизу.", categoryId: items[0]!.category.id, deliveryAvailable: false }
  const { id: listingId } = await creator.api.ok<{ id: string }>(creator.api.post("/me/listings", vase), 201)
  await creator.api.ok(creator.api.post(`/me/listings/${listingId}/photos`, { mediaId: await creator.api.upload(solidPng("vase", [120, 90, 60])) }), 201)
  await publishCreator(creator)
  const order = await buyerApi.ok<{ id: string }>(buyerApi.post("/orders", { creatorId: creator.creatorId, listingId, text: "Ваза на заказ." }), 201)
  await creator.api.ok(creator.api.post(`/orders/${order.id}/accept`, { priceMinor: 990000 }), 200)
  await buyerApi.ok(buyerApi.post(`/orders/${order.id}/accept`), 200)
  await creator.api.ok(creator.api.post(`/orders/${order.id}/ready`), 200)
  expect((await creator.api.delete(`/me/listings/${listingId}`)).ok()).toBe(true)

  const page = await (await browser.newContext()).newPage()
  await signIn(page, buyer, "/cabinet/orders")
  await page.getByRole("article").filter({ hasText: creator.displayName }).getByRole("button", { name: "Получил" }).click()
  await page.getByRole("dialog", { name: "Всё получили?" }).getByRole("button", { name: "Получил" }).click()
  await expect(page).toHaveURL(new RegExp(`/cabinet/orders/${order.id}$`))
  await expect(page.getByText("Этой позиции больше нет на витрине", { exact: false })).toBeVisible()
  await page.getByRole("button", { name: "Заказать снова" }).click()
  const form = page.getByRole("dialog", { name: "Заказать у мастера" })
  await form.getByRole("button", { name: "Отправить запрос" }).click()
  await expect(page.getByRole("dialog", { name: "Сообщения" }).getByRole("region", { name: "Заказы" })).toContainText("Ждёт ответа другой стороны")
  await buyerApi.dispose()
})

// The API takes one waiting order of a side at a time, so the chat does not offer to write the second one (ADR 0077).
test("a request that waits hides the button of the next one, and says «Ждёт вас» to the master everywhere (ADR 0077)", async ({ browser }) => {
  test.skip(!(await ordersAreOn()), "orders are off in this backend")
  const creator = await prepareCreator("single", { publish: true })
  const buyer = newPerson("single-buyer")
  await registerConfirmed(buyer)
  const buyerApi = await Api.login(buyer.email, buyer.password)
  const { id: conversationId } = await buyerApi.ok<{ id: string }>(
    buyerApi.post("/conversations", { creatorId: creator.creatorId, text: "Добрый день!", clientMessageId: randomUUID() }),
  )

  const page = await (await browser.newContext()).newPage()
  await signIn(page, buyer, `/cabinet/messages/${conversationId}`)
  const orders = page.getByRole("dialog", { name: "Сообщения" }).getByRole("region", { name: "Заказы" })
  const start = orders.getByRole("button", { name: "Оформить заказ" })
  await start.click()
  const form = page.getByRole("dialog", { name: "Оформить заказ" })
  await form.getByLabel("Что нужно сделать").fill("Чайник.")
  await form.getByRole("button", { name: "Отправить запрос" }).click()
  await expect(form).toBeHidden()
  await expect(orders).toContainText("Ждёт ответа")
  await expect(start).toHaveCount(0)
  // The button is gone, so the focus goes to the orders and not to the top of the page.
  await expect(orders).toBeFocused()

  const master = await (await browser.newContext()).newPage()
  await signIn(master, creator.person, "/cabinet/orders")
  const row = master.getByRole("article").filter({ hasText: buyer.name })
  await expect(row.getByText("Ждёт вас", { exact: true })).toBeVisible()
  await row.getByRole("link").first().click()
  await expect(master.getByRole("heading", { name: "Запрос заказа" })).toBeVisible()
  await expect(master.getByText("Ждёт вас", { exact: true })).toBeVisible()
  await master.goto(`/cabinet/messages/${conversationId}`)
  const theirs = master.getByRole("dialog", { name: "Сообщения" }).getByRole("region", { name: "Заказы" })
  await expect(theirs.getByText("Ждёт вас", { exact: true })).toBeVisible()
  // The request of the buyer does not stop the master from offering something else.
  await expect(theirs.getByRole("button", { name: "Предложить заказ" })).toBeVisible()

  const { items } = await creator.api.ok<{ items: { id: string }[] }>(creator.api.get(`/orders?conversationId=${conversationId}`))
  await creator.api.ok(creator.api.post(`/orders/${items[0]!.id}/decline`, {}), 200)
  await page.goto(`/cabinet/messages/${conversationId}`)
  await expect(start).toBeVisible()
  await buyerApi.dispose()
})

// The page of an order and the chat do not come from the showcase, so they ask it themselves.
test("a pause of the master is told before an order is written again or in the chat (ADR 0068)", async ({ browser }) => {
  test.skip(!(await ordersAreOn()), "orders are off in this backend")
  const creator = await prepareCreator("resting", { publish: true })
  const buyer = newPerson("resting-buyer")
  await registerConfirmed(buyer)
  const buyerApi = await Api.login(buyer.email, buyer.password)
  const order = await buyerApi.ok<{ id: string }>(buyerApi.post("/orders", { creatorId: creator.creatorId, text: "Миска." }), 201)
  await creator.api.ok(creator.api.post(`/orders/${order.id}/accept`, { priceMinor: 90000 }), 200)
  await buyerApi.ok(buyerApi.post(`/orders/${order.id}/accept`), 200)
  await creator.api.ok(creator.api.post(`/orders/${order.id}/ready`), 200)
  await buyerApi.ok(buyerApi.post(`/orders/${order.id}/complete`), 200)
  const until = new Date(Date.now() + 10 * 24 * 60 * 60_000).toISOString().slice(0, 10)
  await creator.api.ok(creator.api.put("/me/creator-profile/order-pause", { until }))

  const page = await (await browser.newContext()).newPage()
  await signIn(page, buyer, `/cabinet/orders/${order.id}`)
  await expect(page.getByRole("region", { name: "После заказа" })).toContainText("Не принимает заказы до")
  await expect(page.getByRole("button", { name: "Заказать снова" })).toHaveCount(0)
  await page.getByRole("button", { name: "Открыть переписку" }).click()
  await page.getByRole("dialog", { name: "Сообщения" }).getByRole("button", { name: "Оформить заказ" }).click()
  const form = page.getByRole("dialog", { name: "Оформить заказ" })
  await expect(form).toContainText("Не принимает заказы до")
  await expect(form.getByLabel("Что нужно сделать")).toHaveCount(0)
  await buyerApi.dispose()
})

// A master buys from others as well: each notice leads to the list that has the order.
test("the orders that wait for a master who also buys are told by side (ADR 0068)", async ({ browser }) => {
  test.skip(!(await ordersAreOn()), "orders are off in this backend")
  const master = await prepareCreator("both", { publish: true })
  const other = await prepareCreator("both-seller", { publish: true })
  const order = await master.api.ok<{ id: string }>(master.api.post("/orders", { creatorId: other.creatorId, text: "Глина." }), 201)
  await other.api.ok(other.api.post(`/orders/${order.id}/accept`, { priceMinor: 40000 }), 200)

  const page = await (await browser.newContext()).newPage()
  await signIn(page, master.person, "/cabinet")
  const waiting = page.getByRole("region", { name: "Ждут вас" })
  await expect(waiting.getByRole("link", { name: "Заказы покупателей ждут ответа" })).toHaveCount(0)
  await expect(page.getByRole("navigation", { name: "Разделы кабинета" }).getByRole("link", { name: /^Заказы/ })).toContainText("1")
  await waiting.getByRole("link", { name: "Ваши заказы ждут ответа" }).click()
  await expect(page.getByRole("article").filter({ hasText: other.displayName })).toContainText("Ждёт вашего согласия")
  await expect(page.getByRole("navigation", { name: "Чьи заказы" }).getByRole("link", { name: /Я заказал/ })).toContainText("1")
  await page.getByRole("button", { name: /^Уведомления, новых: \d/ }).click()
  await expect(page.getByRole("link", { name: "Ваши заказы ждут ответа: 1" })).toHaveAttribute("href", /role=BUYER/)
})

// A card that is behind the server: the buyer agreed while the master looked at the waiting price. The withdrawal fails, and the card
// reads the order again, so its buttons show what is possible now (review of 2026-12-09).
test("a step that fails because the order moved on reads the order again (ADR 0029)", async ({ browser }) => {
  test.skip(!(await ordersAreOn()), "orders are off in this backend")
  const creator = await prepareCreator("behind", { publish: true })
  const buyer = newPerson("behind-buyer")
  await registerConfirmed(buyer)
  const buyerApi = await Api.login(buyer.email, buyer.password)
  const order = await buyerApi.ok<{ id: string }>(buyerApi.post("/orders", { creatorId: creator.creatorId, text: "Одна чашка." }), 201)
  await creator.api.ok(creator.api.post(`/orders/${order.id}/accept`, { priceMinor: 120000 }), 200)

  const page = await (await browser.newContext()).newPage()
  await signIn(page, creator.person, "/cabinet/orders")
  const card = page.getByRole("article").filter({ hasText: buyer.name })
  await expect(card.getByRole("button", { name: "Отозвать" })).toBeVisible()

  await buyerApi.ok(buyerApi.post(`/orders/${order.id}/accept`), 200)
  await buyerApi.dispose()
  await card.getByRole("button", { name: "Отозвать" }).click()
  await expect(card.getByRole("button", { name: "Отменить" })).toBeVisible()
  await expect(card).toContainText("В работе")
})
