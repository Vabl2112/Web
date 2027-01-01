import { expect, test } from "./support/test"
import { Api, boardIsOn, newPerson, ordersAreOn, prepareCreator, registerConfirmed, signIn } from "./support/world"

// ADR 0084: what has changed in another window or on the phone while a page stood open here.

interface MyListing {
  id: string
  title: string
  description: string
  category: { id: string }
  priceFromMinor?: number
  deliveryAvailable: boolean
  reviewStatus: string
}

/** Another device of the same person changes one field of the listing: the API takes the whole of it. */
async function changeListing(api: Api, id: string, change: object) {
  const { title, description, category, priceFromMinor, deliveryAvailable } = await api.ok<MyListing>(api.get(`/me/listings/${id}`))
  await api.ok(api.put(`/me/listings/${id}`, { title, description, categoryId: category.id, priceFromMinor, deliveryAvailable, inStock: true, ...change }))
}

const listingsOf = async (api: Api) => (await api.ok<{ items: MyListing[] }>(api.get("/me/listings"))).items

test("a form that stood open saves only what was changed in it (ADR 0084)", async ({ page }) => {
  const creator = await prepareCreator("twodevices", { publish: true })
  const [listing] = await listingsOf(creator.api)
  await signIn(page, creator.person, "/cabinet/listings")
  await page.getByRole("button", { name: "Изменить", exact: true }).click()
  const form = page.getByRole("dialog", { name: "Изменить позицию" })
  await expect(form.getByLabel("Название")).toHaveValue(listing!.title)
  await changeListing(creator.api, listing!.id, { priceFromMinor: 990000 })
  await form.getByLabel("Название").fill("Кружка с телефона и с компьютера")

  // The draft that lies in this tab does not bring the old price back either.
  await page.reload()
  await page.getByRole("button", { name: "Изменить", exact: true }).click()
  await expect(form.getByLabel("Название")).toHaveValue("Кружка с телефона и с компьютера")
  await expect(form.getByLabel("Цена, ₽")).toHaveValue("9900")

  await changeListing(creator.api, listing!.id, { priceFromMinor: 880000 })
  await form.getByRole("button", { name: "Сохранить" }).click()
  await expect(form).toBeHidden()
  await expect(page.getByRole("heading", { name: "Кружка с телефона и с компьютера" })).toBeVisible()
  const [saved] = await listingsOf(creator.api)
  expect(saved).toMatchObject({ title: "Кружка с телефона и с компьютера", priceFromMinor: 880000 })
})

test("the showcase keeps the words written on another device, and the form shows them after the save (ADR 0084)", async ({ page }) => {
  const creator = await prepareCreator("twoprofiles", { publish: true })
  await signIn(page, creator.person, "/cabinet/profile")
  await expect(page.getByLabel("Название витрины")).toHaveValue(creator.displayName)
  const now = await creator.api.ok<{ displayName: string; category: { id: string }; tags: string[] }>(creator.api.get("/me/creator-profile"))
  const body = { displayName: now.displayName, categoryId: now.category.id, cityId: creator.cityId, tags: now.tags, bio: "Написано с телефона." }
  await creator.api.ok(creator.api.put("/me/creator-profile", body))

  await page.getByLabel("Теги").fill("чашки")
  await page.getByRole("button", { name: "Сохранить", exact: true }).click()
  await expect(page.getByText("Сохранено.")).toBeVisible()
  await expect(page.getByLabel("О себе")).toHaveValue("Написано с телефона.")
  expect(await creator.api.ok(creator.api.get("/me/creator-profile"))).toMatchObject({ bio: "Написано с телефона.", tags: ["чашки"] })
})

test("a listing deleted elsewhere is named, not only «Не найдено» (ADR 0084)", async ({ page }) => {
  const creator = await prepareCreator("gonelisting", { publish: true })
  const [first] = await listingsOf(creator.api)
  const lesson = { type: "SERVICE", title: "Урок лепки", description: "Час за кругом.", categoryId: first!.category.id, deliveryAvailable: false }
  const extra = await creator.api.ok<{ id: string }>(creator.api.post("/me/listings", lesson))
  await signIn(page, creator.person, "/cabinet/listings")
  await page.getByRole("listitem").filter({ hasText: "Урок лепки" }).getByRole("button", { name: "Изменить", exact: true }).click()
  await creator.api.ok(creator.api.delete(`/me/listings/${extra.id}`), 204)
  await page.getByLabel("Название").fill("Урок лепки для двоих")
  await page.getByRole("button", { name: "Сохранить" }).click()

  await expect(page.getByText("Позиции «Урок лепки» больше нет: её удалили в другом окне или на другом устройстве.")).toBeVisible()
  await expect(page.getByRole("dialog")).toBeHidden()
  await expect(page.getByRole("heading", { name: "Урок лепки" })).toBeHidden()
})

test("a calculator changed elsewhere is not overwritten without a question (ADR 0084)", async ({ page }) => {
  const creator = await prepareCreator("twocalculators", { publish: true })
  await signIn(page, creator.person, "/cabinet/calculator")
  await page.getByRole("button", { name: /Любая работа/ }).click()
  await page.getByRole("button", { name: "Сохранить калькулятор" }).click()
  await page.getByRole("button", { name: "Сохранить с этими ценами" }).click()
  await expect(page.getByText("Калькулятор сохранён")).toBeVisible()

  const stored = () => creator.api.ok<{ title: string }>(creator.api.get("/me/calculator"))
  await creator.api.ok(creator.api.put("/me/calculator", { ...(await stored()), title: "Цена с телефона" }))
  await page.getByLabel("Заголовок").fill("Цена с компьютера")
  await page.getByRole("button", { name: "Сохранить калькулятор" }).click()
  const question = page.getByRole("alertdialog", { name: "Калькулятор изменили в другом окне" })
  await question.getByRole("button", { name: "Отмена" }).click()
  expect((await stored()).title).toBe("Цена с телефона")

  await page.getByRole("button", { name: "Сохранить калькулятор" }).click()
  await question.getByRole("button", { name: "Сохранить отсюда" }).click()
  await expect(page.getByText("Калькулятор сохранён")).toBeVisible()
  expect((await stored()).title).toBe("Цена с компьютера")

  // What was saved here is what the next save begins with: there is nothing to ask about.
  await page.getByLabel("Заголовок").fill("Цена снова с компьютера")
  await page.getByRole("button", { name: "Сохранить калькулятор" }).click()
  await expect.poll(async () => (await stored()).title).toBe("Цена снова с компьютера")
  await expect(question).toBeHidden()
})

test("an order is not sent at a price the buyer has not seen (ADR 0084)", async ({ page }) => {
  test.skip(!(await ordersAreOn()), "orders are off in this backend")
  const creator = await prepareCreator("pricier", { publish: true })
  const buyer = newPerson("looker")
  await registerConfirmed(buyer)
  const [listing] = await listingsOf(creator.api)
  await signIn(page, buyer, `/listings/${listing!.id}`)
  await page.getByRole("button", { name: "Заказать" }).click()
  const form = page.getByRole("dialog", { name: "Заказать у мастера" })
  await expect(form).toContainText(/цену витрины, 2[\s  ]500/)
  await changeListing(creator.api, listing!.id, { priceFromMinor: 900000 })
  await form.getByLabel("Что нужно сделать").fill("Одну кружку.")
  await form.getByRole("button", { name: "Отправить запрос" }).click()

  await expect(form.getByText("Мастер изменил цену этой позиции.", { exact: false })).toBeVisible()
  await expect(form).toContainText(/цену витрины, 9[\s  ]000/)
  await expect(form.getByLabel("Что нужно сделать")).toHaveValue("Одну кружку.")
  await form.getByRole("button", { name: "Отправить запрос" }).click()
  await expect(page.getByRole("dialog", { name: "Сообщения" })).toContainText("Ждёт ответа мастера")
  const orders = await creator.api.ok<{ items: { listing: { priceMinor: number } }[] }>(creator.api.get("/orders?role=CREATOR"))
  expect(orders.items.map((order) => order.listing.priceMinor)).toEqual([900000])
})

test("a master who answers an order or a request that is gone reads why (ADR 0084)", async ({ page }) => {
  test.skip(!(await ordersAreOn()) || !(await boardIsOn()), "orders or the board are off in this backend")
  const creator = await prepareCreator("latemaster", { publish: true })
  const buyer = newPerson("quickbuyer")
  await registerConfirmed(buyer)
  const api = await Api.login(buyer.email, buyer.password)
  const order = await api.ok<{ id: string }>(api.post("/orders", { creatorId: creator.creatorId, text: "Две кружки." }))
  await signIn(page, creator.person, `/cabinet/orders/${order.id}`)
  await page.getByRole("button", { name: "Назвать цену" }).click()
  const answer = page.getByRole("dialog", { name: "Назвать цену" })
  await answer.getByLabel("Цена, ₽").fill("3000")
  await api.ok(api.post(`/orders/${order.id}/cancel`, {}))
  await answer.getByRole("button", { name: "Назвать цену" }).click()
  await expect(answer).toBeHidden()
  await expect(page.getByText("Заказ уже изменился.", { exact: false })).toBeVisible()
  await expect(page.getByText("Отменён покупателем")).toBeVisible()

  const [listing] = await listingsOf(creator.api)
  const tender = await api.ok<{ id: string }>(api.post("/tenders", { title: "Ваза", text: "Белая, высокая.", categoryId: listing!.category.id }))
  await page.goto(`/cabinet/tenders/${tender.id}`)
  await page.getByLabel("Цена, ₽").fill("1000")
  await page.getByLabel("Сообщение покупателю").fill("Сделаю за неделю.")
  await api.ok(api.post(`/tenders/${tender.id}/close`, {}))
  await page.getByRole("button", { name: "Откликнуться" }).click()
  await expect(page.getByText("Заявка не найдена или уже закрыта.")).toBeVisible()
  await expect(page.getByLabel("Сообщение покупателю")).toBeHidden()
})

test("the cabinet shows the decision of the team on the return to the tab (ADR 0084)", async ({ page }) => {
  const creator = await prepareCreator("waiter", { publish: true })
  const [first] = await listingsOf(creator.api)
  await page.clock.install()
  await signIn(page, creator.person, "/cabinet/listings")
  await expect(page.getByRole("heading", { name: first!.title })).toBeVisible()
  const made = { type: "SERVICE", title: "Сделано с телефона", description: "Час.", categoryId: first!.category.id, deliveryAvailable: false }
  const { id } = await creator.api.ok<{ id: string }>(creator.api.post("/me/listings", made))
  const comeBack = async () => {
    await page.clock.fastForward("01:00")
    await page.evaluate(() => window.dispatchEvent(new Event("focus")))
  }
  await comeBack()
  await expect(page.getByRole("heading", { name: "Сделано с телефона" })).toBeVisible()

  // The listing in the open form goes on the phone: the window says so instead of standing empty.
  const row = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Сделано с телефона" }) })
  await row.getByRole("button", { name: "Изменить", exact: true }).click()
  await expect(page.getByLabel("Название")).toHaveValue("Сделано с телефона")
  await creator.api.ok(creator.api.delete(`/me/listings/${id}`), 204)
  await comeBack()
  await expect(page.getByRole("dialog").getByText("Этой позиции больше нет", { exact: false })).toBeVisible()
})
