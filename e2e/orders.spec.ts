import { expect, test } from "@playwright/test"
import { Api, newPerson, ordersAreOn, prepareCreator, registerConfirmed, signIn } from "./support/world"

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
  await expect(buyerPage.getByRole("region", { name: "История заказа" })).toContainText("Покупатель согласился, заказ в работе")
  await expect(buyerPage.getByText(/Оценк[аи] покупател/)).toHaveCount(0)
  await buyerPage.goto("/cabinet/orders?state=CLOSED")
  await expect(buyerPage.getByRole("article").filter({ hasText: creator.displayName })).toContainText("Получен")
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
