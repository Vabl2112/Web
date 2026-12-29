import { expect, test } from "./support/test"
import { solidPng } from "./support/image"
import { waitForMail } from "./support/mail"
import { ADMIN, Api, type Creator, type Person, adminApi, boardIsOn, newPerson, prepareCreator, registerConfirmed, signIn } from "./support/world"

// ADR 0047 (AC-71..74 in the part of the web client): the board where buyers ask and masters answer with a price.

interface Request {
  id: string
  title: string
}

/** A request of [buyer] through the API, in the first category; the title is of this run only. */
async function publish(buyer: Api, person: Person, text = "Белые, 25 см."): Promise<Request> {
  const categories = await buyer.ok<{ items: { id: string }[] }>(buyer.get("/categories"))
  const title = `Шесть тарелок ${person.name}`
  const { id } = await buyer.ok<{ id: string }>(buyer.post("/tenders", { title, text, categoryId: categories.items[0]!.id, budgetMinor: 1500000 }), 201)
  return { id, title }
}

const answer = (creator: Creator, request: Request, priceMinor: number, text = "Делала такой набор.") =>
  creator.api.ok(creator.api.put(`/tenders/${request.id}/bid`, { priceMinor, text }), 200)

test.beforeEach(async () => {
  test.skip(!(await boardIsOn()), "the board is off in this backend")
})

test("a buyer publishes a request, two masters answer, the buyer chooses one and there is an order (AC-71..73)", async ({ browser }) => {
  const [first, second] = [await prepareCreator("bidder", { publish: true }), await prepareCreator("rival", { publish: true })]
  const buyer = newPerson("asker")
  await registerConfirmed(buyer)
  const title = `Кружка с лисой ${buyer.name}`

  // A buyer has only their own requests on the page; the form names what is missing before it sends anything.
  const buyerPage = await (await browser.newContext()).newPage()
  await signIn(buyerPage, buyer, "/cabinet/tenders")
  await expect(buyerPage.getByRole("navigation", { name: "Заявки", exact: true })).toHaveCount(0)
  await buyerPage.getByRole("link", { name: "Разместить заявку" }).first().click()
  await buyerPage.getByRole("button", { name: "Разместить заявку" }).click()
  await expect(buyerPage.getByText("Напишите, что вам нужно.")).toBeVisible()
  await expect(buyerPage.getByText("Выберите категорию.")).toBeVisible()
  await buyerPage.getByLabel("Что вам нужно").fill(title)
  await buyerPage.getByLabel("Подробности").fill("На 300 мл, лиса сидит на ручке.")
  await buyerPage.getByLabel("Категория").selectOption({ index: 1 })
  await buyerPage.getByLabel("Бюджет до, ₽ (необязательно)").fill("5000")
  await buyerPage.locator('input[type="file"]').setInputFiles([solidPng("fox1", [200, 120, 40]), solidPng("fox2", [90, 60, 40])])
  const chosen = buyerPage.getByRole("list", { name: "Выбранные фото" })
  await expect(chosen.getByRole("listitem")).toHaveCount(2)
  await buyerPage.getByRole("button", { name: "Убрать фото 2" }).click()
  await expect(chosen.getByRole("listitem")).toHaveCount(1)
  await buyerPage.getByRole("button", { name: "Разместить заявку" }).click()
  await expect(buyerPage.getByRole("heading", { name: title })).toBeVisible()
  await expect(buyerPage.getByRole("list", { name: "Фото к заявке" }).getByRole("listitem")).toHaveCount(1)
  await expect(buyerPage.getByText("Откликов пока нет", { exact: false })).toBeVisible()
  const address = new URL(buyerPage.url()).pathname

  // A master finds it on the board and answers; the price is needed.
  const masterPage = await (await browser.newContext()).newPage()
  await signIn(masterPage, first.person, "/cabinet/tenders")
  const card = masterPage.getByRole("article").filter({ hasText: title })
  await expect(card).toContainText(/Бюджет до 5[\s  ]000/)
  // The filter by another category takes it away, and the filter by no category brings it back.
  await masterPage.getByRole("link", { name: "Пирсинг", exact: true }).click()
  await expect(masterPage).toHaveURL(/categoryId=/)
  await expect(card).toHaveCount(0)
  await masterPage.getByRole("link", { name: "Все", exact: true }).click()
  await card.getByRole("link", { name: title }).click()
  await expect(masterPage.getByRole("definition").filter({ hasText: buyer.name })).toBeVisible()
  await expect(masterPage.getByRole("region", { name: "Отклики мастеров" })).toHaveCount(0)
  const form = masterPage.getByRole("form", { name: "Ваш отклик" })
  await form.getByRole("button", { name: "Откликнуться" }).click()
  await expect(form.getByText("Укажите цену.")).toBeVisible()
  await form.getByLabel("Цена, ₽").fill("4500")
  await form.getByLabel("Сообщение покупателю").fill("Сделаю за неделю, глазурь на выбор.")
  await form.getByRole("button", { name: "Откликнуться" }).click()
  const mine = masterPage.getByRole("region", { name: "Мой отклик" })
  await expect(mine).toContainText(/4[\s  ]500/)

  // Another master sees that somebody has answered, not the price or the text.
  const rivalPage = await (await browser.newContext()).newPage()
  await signIn(rivalPage, second.person, address)
  await expect(rivalPage.getByRole("heading", { name: title })).toBeVisible()
  await expect(rivalPage.getByRole("definition").filter({ hasText: /^1$/ })).toBeVisible()
  await expect(rivalPage.getByText("глазурь на выбор", { exact: false })).toHaveCount(0)
  await rivalPage.getByLabel("Цена, ₽").fill("7000")
  await rivalPage.getByLabel("Сообщение покупателю").fill("Сделаю из фарфора.")
  await rivalPage.getByRole("button", { name: "Откликнуться" }).click()
  await expect(rivalPage.getByRole("region", { name: "Мой отклик" })).toContainText("Сделаю из фарфора.")

  // The buyer hears of the answers from the bell, compares them and chooses one; the order is there at once.
  await buyerPage.goto("/")
  await buyerPage.getByRole("button", { name: "Уведомления, новых: 1" }).click()
  await buyerPage.getByRole("link", { name: "Есть отклики на ваши заявки: 1" }).click()
  await buyerPage.getByRole("link", { name: title }).click()
  const bids = buyerPage.getByRole("region", { name: "Отклики мастеров" })
  await expect(bids.getByRole("article")).toHaveCount(2)
  const best = bids.getByRole("article").filter({ hasText: first.displayName })
  await expect(best).toContainText("Сделаю за неделю, глазурь на выбор.")
  await best.getByRole("button", { name: "Выбрать" }).click()
  const dialog = buyerPage.getByRole("dialog", { name: "Выбрать этого мастера?" })
  await expect(dialog).toContainText(/4[\s  ]500/)
  await dialog.getByRole("button", { name: "Выбрать" }).click()
  await expect(buyerPage).toHaveURL(/\/cabinet\/orders\/[0-9a-f-]+$/)
  await expect(buyerPage.getByRole("heading", { name: "Заказ по заявке" })).toBeVisible()
  await expect(buyerPage.getByText("Мастер работает над заказом.")).toBeVisible()
  await buyerPage.getByRole("link", { name: "Открыть заявку на бирже" }).click()
  await expect(buyerPage.getByText("Вы выбрали мастера, по заявке есть заказ.")).toBeVisible()
  await expect(buyerPage.getByRole("button", { name: "Выбрать", exact: true })).toHaveCount(0)

  // Both masters learn how it ended; only the chosen one has the order.
  await masterPage.goto("/cabinet/tenders?view=answered")
  await expect(masterPage.getByRole("article").filter({ hasText: title })).toContainText("Покупатель выбрал вас.")
  await masterPage.getByRole("link", { name: title }).click()
  await masterPage.getByRole("link", { name: "Открыть заказ" }).click()
  await expect(masterPage.getByRole("button", { name: "Готово" })).toBeVisible()
  await rivalPage.reload()
  await expect(rivalPage.getByText("Покупатель выбрал другого мастера.")).toBeVisible()
  await expect(rivalPage.getByRole("link", { name: "Открыть заказ" })).toHaveCount(0)
})

test("the master gives the order up, and the buyer opens the request again with the answers it had (AC-74, ADR 0063)", async ({ browser }) => {
  const [first, second] = [await prepareCreator("gaveup", { publish: true }), await prepareCreator("stayed", { publish: true })]
  const buyer = newPerson("again")
  await registerConfirmed(buyer)
  const buyerApi = await Api.login(buyer.email, buyer.password)
  const categoryId = (await (await buyerApi.get("/categories")).json() as { items: { id: string }[] }).items[0]!.id
  const tender = await buyerApi.ok<{ id: string }>(buyerApi.post("/tenders", { title: "Сервиз на шесть персон", text: "Белый, с каймой.", categoryId }), 201)
  const bid = { priceMinor: 900000, text: "Сделаю за месяц." }
  const { myBid } = await first.api.ok<{ myBid: { id: string } }>(first.api.put(`/tenders/${tender.id}/bid`, bid))
  await second.api.ok(second.api.put(`/tenders/${tender.id}/bid`, { ...bid, priceMinor: 950000 }))
  const chosen = await buyerApi.ok<{ orderId: string }>(buyerApi.post(`/tenders/${tender.id}/choose`, { bidId: myBid.id }))
  await first.api.ok(first.api.post(`/orders/${chosen.orderId}/cancel`, { reason: "Заболела." }))
  await buyerApi.dispose()

  // From the cancelled order the buyer goes back to the request and opens it again.
  const page = await (await browser.newContext()).newPage()
  await signIn(page, buyer, `/cabinet/orders/${chosen.orderId}`)
  await page.getByRole("link", { name: "Вернуться к заявке" }).click()
  await expect(page.getByText("Заказ по заявке отменён.", { exact: false })).toBeVisible()
  await page.getByRole("button", { name: "Открыть заявку снова" }).click()
  await expect(page.getByText("Открыта снова", { exact: true })).toBeVisible()
  const answers = page.getByRole("region", { name: "Отклики мастеров" })
  await expect(answers.getByRole("article")).toHaveCount(1)
  await expect(answers.getByRole("article")).toContainText(second.displayName)
  await expect(answers.getByRole("button", { name: "Выбрать" })).toBeVisible()
})

test("an answer that has changed is not chosen by mistake, and a master takes an answer back (AC-72, AC-73)", async ({ browser }) => {
  const creator = await prepareCreator("changer", { publish: true })
  const buyer = newPerson("careful")
  await registerConfirmed(buyer)
  const buyerApi = await Api.login(buyer.email, buyer.password)
  const request = await publish(buyerApi, buyer)
  await answer(creator, request, 1000000)

  const buyerPage = await (await browser.newContext()).newPage()
  await signIn(buyerPage, buyer, `/cabinet/tenders/${request.id}`)
  const bids = buyerPage.getByRole("region", { name: "Отклики мастеров" })
  await bids.getByRole("button", { name: "Выбрать" }).click()

  // The master raises the price while the buyer looks at the old one.
  await answer(creator, request, 1200000)
  await buyerPage.getByRole("dialog").getByRole("button", { name: "Выбрать" }).click()
  await expect(bids.getByText("Мастер изменил или отозвал этот отклик.", { exact: false })).toBeVisible()
  await expect(bids.getByRole("article")).toContainText(/12[\s  ]000/)

  // The master changes the answer on the page and then takes it back.
  const masterPage = await (await browser.newContext()).newPage()
  await signIn(masterPage, creator.person, `/cabinet/tenders/${request.id}`)
  const mine = masterPage.getByRole("region", { name: "Мой отклик" })
  await mine.getByRole("button", { name: "Изменить" }).click()
  await expect(mine.getByLabel("Цена, ₽")).toHaveValue("12000")
  await mine.getByLabel("Цена, ₽").fill("11000")
  await mine.getByRole("button", { name: "Сохранить отклик" }).click()
  await expect(mine).toContainText(/11[\s  ]000/)
  await mine.getByRole("button", { name: "Отозвать" }).click()
  await masterPage.getByRole("alertdialog", { name: "Отозвать отклик?" }).getByRole("button", { name: "Отозвать" }).click()
  await expect(mine.getByRole("button", { name: "Откликнуться" })).toBeVisible()

  // The author closes the request: it leaves the board and the master who has no answer cannot open it.
  await buyerPage.reload()
  // The window asks first; «Отмена» has the focus and changes nothing (ADR 0079).
  await buyerPage.getByRole("button", { name: "Закрыть заявку" }).click()
  const sure = buyerPage.getByRole("alertdialog", { name: "Закрыть заявку?" })
  await expect(sure.getByRole("button", { name: "Отмена" })).toBeFocused()
  await sure.getByRole("button", { name: "Отмена" }).click()
  await expect(sure).toBeHidden()
  await buyerPage.getByRole("button", { name: "Закрыть заявку" }).click()
  await sure.getByRole("button", { name: "Закрыть" }).click()
  await expect(buyerPage.getByText("Вы закрыли заявку.")).toBeVisible()
  await masterPage.reload()
  await expect(masterPage.getByText("Заявка не найдена или уже закрыта.")).toBeVisible()
  await buyerApi.dispose()
})

test("the board is for masters with a published showcase, and a guest comes to the form through the catalog (AC-71)", async ({ page, browser }) => {
  const draft = await prepareCreator("drafter")
  await signIn(page, draft.person, "/cabinet/tenders")
  await expect(page.getByText("Заявки покупателей видят мастера с опубликованной витриной.", { exact: false })).toBeVisible()

  const buyer = newPerson("guest")
  await registerConfirmed(buyer)
  const guest = await (await browser.newContext()).newPage()
  await guest.goto("/creators")
  await guest.getByRole("complementary", { name: "Биржа" }).getByRole("link", { name: "Разместить заявку" }).click()
  await expect(guest).toHaveURL(/\/login\?returnTo=/)
  await guest.getByLabel("Почта").fill(buyer.email)
  await guest.getByLabel("Пароль").fill(buyer.password)
  await guest.getByRole("button", { name: "Войти" }).click()
  await expect(guest.getByRole("heading", { name: "Новая заявка" })).toBeVisible()
})

test("a new person who wants to publish a request is back at the form after the registration", async ({ page }) => {
  const person = newPerson("newcomer")
  await page.goto("/listings")
  await page.getByRole("complementary", { name: "Биржа" }).getByRole("link", { name: "Разместить заявку" }).click()
  await page.getByRole("link", { name: "Зарегистрироваться" }).click()
  await page.getByLabel("Имя").fill(person.name)
  await page.getByLabel("Почта").fill(person.email)
  await page.getByLabel("Пароль").fill(person.password)
  await page.getByRole("checkbox", { name: /Я принимаю/ }).click()
  await page.getByRole("checkbox", { name: /18 лет/ }).click()
  await page.getByRole("button", { name: "Создать аккаунт" }).click()

  // The page names the address, so a mistake in it is seen at once.
  await expect(page).toHaveURL(/\/verify-email\?returnTo=/)
  await expect(page.getByRole("main")).toContainText(person.email)
  const mail = await waitForMail(person.email, /Подтвердите/)
  await page.getByLabel("Код из письма").fill(/код ([0-9]{6})/.exec(mail.subject)![1]!)
  await page.getByRole("button", { name: "Подтвердить" }).click()
  await page.getByRole("link", { name: "Продолжить" }).click()
  await expect(page.getByRole("heading", { name: "Новая заявка" })).toBeVisible()
  await expect(page.getByLabel("Что вам нужно")).toBeVisible()
})

// The page reads the request again when the person comes back to the tab; a failure of that must not throw away a half-written answer.
test("an answer that is being written survives a reading of the page that failed", async ({ page }) => {
  const creator = await prepareCreator("writer", { publish: true })
  const buyer = newPerson("waiting")
  await registerConfirmed(buyer)
  const buyerApi = await Api.login(buyer.email, buyer.password)
  const request = await publish(buyerApi, buyer)
  await buyerApi.dispose()
  await signIn(page, creator.person, `/cabinet/tenders/${request.id}`)
  const text = page.getByLabel("Сообщение покупателю")
  await text.fill("Обожгу дважды, упакую в коробку.")

  let failed = 0
  await page.route(`**/v1/tenders/${request.id}`, async (route) => {
    failed += 1
    await route.fulfill({ status: 503, contentType: "application/problem+json", body: "{}" })
  })
  await expect
    .poll(async () => {
      await page.evaluate(() => window.dispatchEvent(new Event("focus")))
      return failed
    }, { timeout: 15_000 })
    .toBeGreaterThan(0)
  await expect(text).toHaveValue("Обожгу дважды, упакую в коробку.")
})

test("a master complains about a request, and an administrator takes it down with a reason (AC-74)", async ({ page, browser }) => {
  await (await adminApi()).dispose()
  const creator = await prepareCreator("watcher", { publish: true })
  const buyer = newPerson("spammer")
  await registerConfirmed(buyer)
  const buyerApi = await Api.login(buyer.email, buyer.password)
  const request = await publish(buyerApi, buyer, "Продаю курсы, пишите.")
  const answered = await prepareCreator("answered", { publish: true })
  await answer(answered, request, 1400000)
  await buyerApi.dispose()

  await signIn(page, creator.person, `/cabinet/tenders/${request.id}`)
  await page.getByRole("button", { name: "Пожаловаться" }).click()
  await page.getByRole("radio", { name: "Спам или реклама" }).click()
  await page.getByRole("button", { name: "Отправить жалобу" }).click()
  await expect(page.getByText("Спасибо, жалоба отправлена.", { exact: false })).toBeVisible()

  const admin = await (await browser.newContext()).newPage()
  await signIn(admin, ADMIN, "/admin/complaints")
  const complaint = admin.getByRole("listitem").filter({ hasText: creator.person.email })
  await expect(complaint).toContainText("Заявка")
  await admin.goto((await complaint.getByRole("link", { name: request.title }).getAttribute("href"))!)
  await admin.getByRole("button", { name: "Снять с биржи" }).click()
  const dialog = admin.getByRole("dialog", { name: "Снять заявку с биржи" })
  await dialog.getByLabel("Причина").fill("Это реклама, а не заявка.")
  await dialog.getByRole("button", { name: "Снять" }).click()
  await expect(admin.getByText("Администратор снял заявку. Причина: Это реклама, а не заявка.")).toBeVisible()
  // The complaint is closed as well: left open, the ones of every run would fill the first page of the queue.
  await admin.goto("/admin/complaints")
  await complaint.getByRole("button", { name: "Меры приняты" }).click()
  await admin.getByRole("button", { name: "Закрыть жалобу" }).click()
  await expect(complaint).toHaveCount(0)

  await page.reload()
  await expect(page.getByText("Заявка не найдена или уже закрыта.")).toBeVisible()
  // The master who answered learns that it is gone and keeps the own answer, but not what the request said (ADR 0050).
  const master = await (await browser.newContext()).newPage()
  await signIn(master, answered.person, "/cabinet/tenders?view=answered")
  await master.getByRole("link", { name: "Заявка снята" }).click()
  await expect(master.getByRole("heading", { name: "Заявка снята" })).toBeVisible()
  await expect(master.getByText("Администратор снял заявку.")).toBeVisible()
  await expect(master.getByText("Продаю курсы, пишите.")).toHaveCount(0)
  await expect(master.getByText("Любой", { exact: true })).toHaveCount(0)
  await answered.api.dispose()
  const author = await (await browser.newContext()).newPage()
  await signIn(author, buyer, "/cabinet/tenders?view=mine&state=CLOSED")
  await expect(author.getByRole("article").filter({ hasText: request.title })).toContainText("Причина: Это реклама, а не заявка.")
})
