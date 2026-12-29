import { expect, test } from "./support/test"
import { waitForMail } from "./support/mail"
import { adminApi, ADMIN, Api, newPerson, ordersAreOn, prepareCreator, registerConfirmed, signIn } from "./support/world"

// AC-15, AC-16, AC-17 and AC-40 (б) in the part of the web client.
test.describe("moderation", () => {
  // The specs sign in as the administrator through the login page; on an empty database that account does not exist yet.
  test.beforeAll(async () => {
    await (await adminApi()).dispose()
  })

  test("a rejection with a reason reaches the creator, and the showcase is public after the fix is approved (AC-15, AC-16)", async ({ page, browser }) => {
    const creator = await prepareCreator("reject", { submit: true })
    await signIn(page, ADMIN, "/admin/moderation")
    const row = page.getByRole("link", { name: new RegExp(creator.displayName) })
    await expect(row).toBeVisible()
    await row.click()

    // Approving the showcase approves its content, so there is no second button for that; the rest is in the menu (ADR 0042).
    await expect(page.getByRole("button", { name: "Одобрить витрину" })).toBeVisible()
    await expect(page.getByRole("button", { name: /Одобрить всё ожидающее/ })).toHaveCount(0)
    await expect(page.getByRole("button", { name: "Приостановить витрину…" })).toHaveCount(0)
    // Nothing was decided about a new showcase, so there is no history of it (ADR 0077).
    const earlier = page.getByRole("region", { name: "Что решали раньше" })
    await page.waitForLoadState("networkidle")
    await expect(earlier).toHaveCount(0)
    await page.getByRole("button", { name: "Отклонить…" }).click()
    const dialog = page.getByRole("dialog")
    await dialog.getByRole("button", { name: "Отклонить", exact: true }).click()
    await expect(dialog.getByText("Укажите причину.")).toBeVisible()
    await dialog.getByLabel("Причина").fill("Фото не ваши.")
    await dialog.getByRole("button", { name: "Отклонить", exact: true }).click()
    await expect(dialog).toBeHidden()
    await expect(page.getByText(`Витрина «${creator.displayName}» отклонена.`)).toBeVisible()
    await expect(page).not.toHaveURL(new RegExp(creator.creatorId))

    // The creator sees the status and the reason in the cabinet.
    const profile = await creator.api.ok<{ status: string; rejectionReason?: string }>(creator.api.get("/me/creator-profile"))
    expect(profile.status).toBe("REJECTED")
    expect(profile.rejectionReason).toBe("Фото не ваши.")
    const creatorPage = await (await browser.newContext()).newPage()
    await signIn(creatorPage, creator.person, "/cabinet")
    await expect(creatorPage.getByText("Фото не ваши.")).toBeVisible()

    // The bell of the header tells the same: the showcase was sent back, and why.
    await creatorPage.getByRole("button", { name: /^Уведомления/ }).click()
    const bell = creatorPage.getByRole("dialog")
    await expect(bell.getByText("Витрину отклонили")).toBeVisible()
    await expect(bell.getByText("Фото не ваши.")).toBeVisible()
    await creatorPage.keyboard.press("Escape")

    // After the fix the creator sends it again and the moderator approves it.
    await creator.api.ok(creator.api.post("/me/creator-profile/submit"), 200)
    await page.goto(`/admin/moderation/${creator.creatorId}`)
    await expect(earlier).toContainText("Фото не ваши.")
    await page.getByRole("button", { name: "Одобрить витрину" }).click()
    await expect(page.getByText(`Витрина «${creator.displayName}» одобрена.`)).toBeVisible()
    await page.getByRole("link", { name: "Открыть её карточку" }).click()
    await expect(page.getByText("Опубликована", { exact: true })).toBeVisible()
    // The line belonged to the page that opened after the decision.
    await expect(page.getByText(`Витрина «${creator.displayName}» одобрена.`)).toHaveCount(0)

    const anonymous = await Api.anonymous()
    expect((await anonymous.get(`/creators/${creator.creatorId}`)).status()).toBe(200)
    await anonymous.dispose()
    await creatorPage.context().close()
  })

  test("on a phone both decisions about a photo can be pressed, a photo opens large, and the calculator is on the card", async ({ page }) => {
    const creator = await prepareCreator("tiles", { submit: true })
    const calculator = { title: "Сколько стоит кружка", currency: "RUB", formula: "size * 100", parameters: [{ id: "size", label: "Объём", kind: "SLIDER", min: 1, max: 5, step: 1, defaultValue: 2 }] }
    await creator.api.ok(creator.api.put("/me/calculator", calculator), 200)
    await page.setViewportSize({ width: 375, height: 812 })
    await signIn(page, ADMIN, `/admin/moderation/${creator.creatorId}`)

    const tiles = page.getByRole("listitem").filter({ has: page.getByRole("button", { name: /^Открыть крупно/ }) })
    await expect(tiles.first()).toBeVisible()
    for (const name of ["Одобрить", "Отклонить"]) {
      for (const button of await tiles.getByRole("button", { name, exact: true }).all()) {
        // What lies under the middle and near both edges of the button is the button itself, not the one of the neighbour.
        const own = await button.evaluate((element) => {
          element.scrollIntoView({ block: "center" })
          const box = element.getBoundingClientRect()
          return [0.05, 0.5, 0.95].every((part) => element.contains(document.elementFromPoint(box.left + box.width * part, box.top + box.height / 2)))
        })
        expect(own, name).toBe(true)
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)

    await page.getByRole("button", { name: /^Открыть крупно/ }).first().click()
    await expect(page.getByRole("dialog")).toContainText("1 из 3")
    await page.keyboard.press("Escape")
    await expect(page.getByRole("region", { name: "Калькулятор" })).toContainText("Сколько стоит кружка")
  })

  test("a suspended showcase disappears from the public pages and comes back when the suspension is lifted (AC-17)", async ({ page, browser }) => {
    const creator = await prepareCreator("suspend", { publish: true })
    const anonymous = await Api.anonymous()
    expect((await anonymous.get(`/creators/${creator.creatorId}`)).status()).toBe(200)

    await signIn(page, ADMIN, `/admin/moderation/${creator.creatorId}`)
    const more = page.getByRole("button", { name: "Ещё" })
    await more.click()
    await page.getByRole("menuitem", { name: "Приостановить витрину…" }).click()
    const dialog = page.getByRole("dialog")
    await expect(dialog.getByLabel("Причина")).toBeFocused()
    await dialog.getByLabel("Причина").fill("Нарушение правил.")
    await dialog.getByRole("button", { name: "Приостановить", exact: true }).click()
    await expect(dialog).toBeHidden()
    // A suspension is no decision of the queue: the card stays open.
    await expect(page).toHaveURL(new RegExp(creator.creatorId))
    // The card is read again after each decision; the line about the suspension says when that is done.
    const suspended = page.getByText("Витрина скрыта администрацией сервиса.")
    await expect(suspended).toBeVisible()
    await expect(suspended).toContainText("Причина: Нарушение правил.")
    // The master reads the reason in a mail and in the cabinet, and has whom to write to (ADR 0064).
    expect((await waitForMail(creator.person.email, /Ваша витрина на EGG скрыта/)).text).toContain("/cabinet")
    const cabinet = await (await browser.newContext()).newPage()
    await signIn(cabinet, creator.person, "/cabinet")
    await expect(cabinet.getByText("Причина: Нарушение правил.", { exact: false })).toBeVisible()
    await expect(cabinet.getByRole("link", { name: "Открыть витрину" })).toHaveCount(0)
    await cabinet.getByRole("button", { name: "Написать команде сайта" }).click()
    await expect(cabinet.getByRole("dialog", { name: "Написать команде" }).getByLabel("Сообщение")).toBeVisible()
    await cabinet.context().close()
    await more.click()
    const lift = page.getByRole("menuitem", { name: "Снять приостановку витрины" })
    await expect(lift).toBeVisible()
    expect((await anonymous.get(`/creators/${creator.creatorId}`)).status()).toBe(404)

    await lift.click()
    await expect(suspended).toHaveCount(0)
    await expect(more).toBeEnabled()
    // The menu that was open fades out and takes the focus back; a click during that closes the new one at once.
    await expect(page.getByRole("menu")).toHaveCount(0)
    await more.click()
    await expect(page.getByRole("menuitem", { name: "Приостановить витрину…" })).toBeVisible()
    expect((await anonymous.get(`/creators/${creator.creatorId}`)).status()).toBe(200)
    await anonymous.dispose()
  })

  test("after a decision the next showcase of the same queue opens, and the queues say how much waits (ADR 0042)", async ({ page }) => {
    const first = await prepareCreator("next", { submit: true })
    const second = await prepareCreator("next", { submit: true })
    const admin = await adminApi()
    const counters = await admin.ok<{ pendingReview: number }>(admin.get("/admin/moderation/counters"))
    expect(counters.pendingReview).toBeGreaterThanOrEqual(2)

    await signIn(page, ADMIN, "/admin/moderation")
    const queue = page.getByRole("navigation", { name: "Очереди" }).getByRole("link", { name: /На проверке/ })
    await expect(queue).toHaveAccessibleName(new RegExp(`ждут: ${counters.pendingReview}$`))
    await page.getByRole("link", { name: new RegExp(second.displayName) }).click()
    await expect(page).toHaveURL(new RegExp(`${second.creatorId}\\?state=PENDING_REVIEW`))
    await page.getByRole("button", { name: "Одобрить витрину" }).click()

    // The first one still waits, so another card opens, not the list; which one depends on what else waits in the database.
    await expect(page.getByText(`Витрина «${second.displayName}» одобрена.`)).toBeVisible()
    await expect(page).toHaveURL(/\/admin\/moderation\/[0-9a-f-]{36}\?state=PENDING_REVIEW$/)
    await expect(page).not.toHaveURL(new RegExp(second.creatorId))
    await expect(page.getByRole("button", { name: "Одобрить витрину" })).toBeVisible()

    await page.goto("/admin/moderation")
    await expect(queue).toHaveAccessibleName(new RegExp(`ждут: ${counters.pendingReview - 1}$`))
    // Leaves the queue as it was: on a database that is used again it would grow with every run.
    await admin.ok(admin.post(`/admin/creators/${first.creatorId}/reject`, { reason: "The end of the test." }), 200)
    await admin.dispose()
    await first.api.dispose()
    await second.api.dispose()
  })

  test("an edited text of a published showcase is marked as seen and leaves its queue (ADR 0042)", async ({ page }) => {
    const creator = await prepareCreator("text", { publish: true })
    const mine = await creator.api.ok<{ displayName: string; category: { id: string } }>(creator.api.get("/me/creator-profile"))
    await creator.api.ok(
      creator.api.put("/me/creator-profile", { displayName: mine.displayName, bio: "Посуда и плитка.", categoryId: mine.category.id, tags: [], cityId: creator.cityId }),
    )

    await signIn(page, ADMIN, `/admin/moderation/${creator.creatorId}?state=CHANGED`)
    await expect(page.getByText("Текст изменён после проверки")).toBeVisible()
    // The creator edits the text once more while the card is open: nothing is approved unseen, and the card shows the new text (ADR 0050).
    await creator.api.ok(
      creator.api.put("/me/creator-profile", { displayName: mine.displayName, bio: "Пишите мне в другом месте.", categoryId: mine.category.id, tags: [], cityId: creator.cityId }),
    )
    await page.getByRole("button", { name: "Текст в порядке" }).click()
    await expect(page.getByText("Пока карточка была открыта, мастер изменил витрину.")).toBeVisible()
    await expect(page.getByText("Пишите мне в другом месте.")).toBeVisible()
    const unseen = await creator.api.ok<{ changedSinceReview: boolean }>(creator.api.get("/me/creator-profile"))
    expect(unseen.changedSinceReview).toBe(true)
    await page.getByRole("button", { name: "Текст в порядке" }).click()
    await expect(page.getByText(`Текст витрины «${creator.displayName}» проверен.`)).toBeVisible()

    const after = await creator.api.ok<{ changedSinceReview: boolean }>(creator.api.get("/me/creator-profile"))
    expect(after.changedSinceReview).toBe(false)
    await creator.api.dispose()
  })

  test("an administrator finds a person by the address and suspends the account from the list (ADR 0043)", async ({ page }) => {
    const creator = await prepareCreator("people", { publish: true })
    await signIn(page, ADMIN, "/admin/people")
    await expect(page.getByRole("heading", { name: "Люди" })).toBeVisible()
    // Before any query the list holds the last registrations.
    await expect(page.getByRole("list", { name: "Аккаунты" }).getByRole("listitem").first()).toBeVisible()

    await page.getByRole("searchbox", { name: "Найти человека" }).fill("a")
    await expect(page.getByText("Введите хотя бы 2 знака.")).toBeVisible()
    await page.getByRole("searchbox", { name: "Найти человека" }).fill(creator.person.email.toUpperCase())
    await expect(page.getByText("Введите хотя бы 2 знака.")).toHaveCount(0)
    const person = page.getByRole("listitem", { name: creator.person.email })
    await expect(person).toBeVisible()
    await expect(page.getByRole("list", { name: "Аккаунты" }).getByRole("listitem")).toHaveCount(1)
    // Somebody's address does not go into the address of the page.
    expect(new URL(page.url()).search).toBe("")
    await expect(person.getByRole("link", { name: creator.displayName })).toHaveAttribute("href", `/admin/moderation/${creator.creatorId}`)

    await person.getByRole("button", { name: "Приостановить…" }).click()
    const dialog = page.getByRole("dialog")
    await expect(dialog.getByText(creator.person.email)).toBeVisible()
    await dialog.getByLabel("Причина").fill("Спам в сообщениях.")
    await dialog.getByRole("button", { name: "Приостановить", exact: true }).click()
    await expect(dialog).toBeHidden()
    await expect(person.getByText("Приостановлен", { exact: true })).toBeVisible()
    expect((await creator.api.get("/me")).status()).toBe(401)

    // What was decided about the person, the newest first, with the reason (AC-80).
    await person.getByRole("button", { name: "История решений" }).click()
    const decisions = person.getByRole("list", { name: "История решений" }).getByRole("listitem")
    await expect(decisions.nth(0)).toContainText("Аккаунт приостановлен")
    await expect(decisions.nth(0)).toContainText("Причина: Спам в сообщениях.")
    await expect(decisions.nth(1)).toContainText("Витрина одобрена")

    // The name of the showcase finds its owner too, and the filter keeps the suspended ones.
    await page.getByLabel("Только приостановленные").check()
    await page.getByRole("searchbox", { name: "Найти человека" }).fill(creator.displayName)
    await expect(person).toBeVisible()
    await person.getByRole("button", { name: "Снять приостановку" }).click()
    await expect(page.getByText("Среди приостановленных никого не нашлось.")).toBeVisible()
    await creator.api.dispose()
  })

  test("the administration answers a buyer with 'no access', and the API with 403 (AC-40 (б))", async ({ page }) => {
    const buyer = newPerson("buyer")
    await registerConfirmed(buyer)
    await signIn(page, buyer, "/admin/moderation")
    await expect(page.getByText("У вас нет доступа к этой странице.")).toBeVisible()

    const api = await Api.login(buyer.email, buyer.password)
    expect((await api.get("/admin/moderation/queue")).status()).toBe(403)
    expect((await api.get("/admin/metrics/inquiries")).status()).toBe(403)
    await api.dispose()
  })

  test("reviews that come right after the orders mark the showcase for the administrators (AC-81)", async ({ page }) => {
    test.skip(!(await ordersAreOn()), "orders are off in this backend")
    const creator = await prepareCreator("quick", { publish: true })
    for (const name of ["one", "two"]) {
      const buyer = newPerson(`quick-${name}`)
      await registerConfirmed(buyer)
      const api = await Api.login(buyer.email, buyer.password)
      const { id } = await api.ok<{ id: string }>(api.post("/orders", { creatorId: creator.creatorId, text: "Кружка." }), 201)
      await creator.api.ok(creator.api.post(`/orders/${id}/accept`, { priceMinor: 100000 }), 200)
      await api.ok(api.post(`/orders/${id}/accept`), 200)
      await creator.api.ok(creator.api.post(`/orders/${id}/ready`), 200)
      await api.ok(api.post(`/orders/${id}/complete`), 200)
      await api.ok(api.post(`/creators/${creator.creatorId}/feedback`, { rating: 5 }), 201)
      await api.dispose()
    }

    await signIn(page, ADMIN, "/admin/metrics")
    const suspicious = page.getByRole("region", { name: "Отзывы сразу после заказа" })
    const entry = suspicious.getByRole("listitem").filter({ hasText: creator.displayName })
    await expect(entry).toContainText("2 отзыва пришли меньше чем через час после запроса заказа. Всего отзывов: 2.")
    await entry.getByRole("link", { name: creator.displayName }).click()
    await expect(page.getByText("Проверьте, настоящие ли это покупатели.")).toBeVisible()
    await expect(page.getByRole("region", { name: "Что решали раньше" })).toContainText("Витрина одобрена")
    await creator.api.dispose()
  })

  test("the metrics page shows the numbers of the pilot (AC-37)", async ({ page }) => {
    await prepareCreator("metrics", { publish: true })
    await signIn(page, ADMIN, "/admin/metrics")
    await expect(page.getByRole("heading", { name: "Метрики" })).toBeVisible()
    // The tabs of the administration show where the person is.
    const tabs = page.getByRole("navigation", { name: "Администрирование" })
    await expect(tabs.getByRole("link", { name: "Метрики" })).toHaveAttribute("aria-current", "page")
    await expect(tabs.getByRole("link", { name: "Модерация" })).not.toHaveAttribute("aria-current", "page")
    await expect(page.getByText("Активных витрин").first()).toBeVisible()
    await expect(page.getByText("Ответили за 72 часа")).toBeVisible()
    await expect(page.getByRole("figure", { name: "Заказы по месяцам" })).toBeVisible()
    await expect(page.getByRole("figure", { name: "Биржа по месяцам" })).toBeVisible()
    // The chart in the dark theme: the labels of the axes are as light as other quiet text, and the legend follows the order of the bars.
    await page.emulateMedia({ colorScheme: "dark" })
    await expect(page.locator("html")).toHaveClass(/dark/)
    const chart = page.locator("[data-chart]").first()
    const quiet = await page.locator("html").evaluate((html) => {
      const probe = html.ownerDocument.body.appendChild(html.ownerDocument.createElement("i"))
      probe.style.color = "var(--muted-foreground)"
      const color = getComputedStyle(probe).color
      probe.remove()
      return color
    })
    await expect(chart.locator("span").first()).toHaveCSS("color", quiet)
    // A bar that holds a number is seen: one without a width would leave an empty chart (ADR 0062).
    await expect(chart.locator("[data-bar]:not([style*='height: 0'])").first()).toBeVisible()
    await expect(chart.locator("[data-chart-legend]")).toHaveText("Новые обращенияС ответом мастера")
    const admin = await adminApi()
    const showcases = await admin.ok<{ byStatus: { status: string; count: number }[] }>(admin.get("/admin/metrics/showcases"))
    await admin.dispose()
    const published = showcases.byStatus.find((entry) => entry.status === "PUBLISHED")?.count ?? 0
    expect(published).toBeGreaterThan(0)
    await expect(page.getByRole("row", { name: new RegExp(`Опубликована\\s+${published.toLocaleString("ru-RU").replace(/\s/g, "\\s")}`) })).toBeVisible()
  })
})

test("an administrator switches the orders off for everybody, after a question, and on again (ADR 0045)", async ({ page }) => {
  const anonymous = await Api.anonymous()
  const ordersOn = async () => (await anonymous.ok<{ features: { orders: boolean } }>(anonymous.get("/meta/client-versions"))).features.orders
  await signIn(page, ADMIN, "/admin/switches")
  const orders = page.getByRole("switch", { name: "Заказы" })
  await expect(orders).toBeChecked()
  try {
    // Cancelled, nothing changes.
    await orders.click()
    const dialog = page.getByRole("dialog", { name: "Выключить: заказы?" })
    await dialog.getByRole("button", { name: "Отмена" }).click()
    await expect(orders).toBeChecked()
    expect(await ordersOn()).toBe(true)

    await orders.click()
    await dialog.getByRole("button", { name: "Выключить" }).click()
    await expect(orders).not.toBeChecked()
    expect(await ordersOn()).toBe(false)
    // The board never works without the orders (ADR 0047): it goes off with them and cannot be switched on.
    const board = page.getByRole("switch", { name: "Биржа" })
    await expect(board).toBeDisabled()
    await expect(board).not.toBeChecked()
    await expect(page.getByText("сначала включите «Заказы»", { exact: false })).toBeVisible()

    await orders.click()
    await expect(orders).toBeChecked()
    expect(await ordersOn()).toBe(true)
  } finally {
    // The other tests need the orders, whatever happened here.
    if (!(await ordersOn())) await orders.click()
    await expect.poll(ordersOn).toBe(true)
    await anonymous.dispose()
  }
})

test("an administrator changes the front page, looks at it first and brings the texts back (ADR 0046)", async ({ page, browser }) => {
  await signIn(page, ADMIN, "/admin/front-page")
  const form = page.getByRole("form", { name: "Главная страница" })
  const highlight = form.getByLabel("Конец заголовка, выделен цветом")
  const guest = await (await browser.newContext()).newPage()
  try {
    await highlight.fill("")
    await form.getByRole("button", { name: "Сохранить" }).click()
    await expect(form.getByText("Поле не может быть пустым.")).toBeVisible()
    await highlight.fill("керамиста")
    await form.getByLabel("Приглашение «Присоединяйтесь к EGG»").uncheck()

    // The preview shows what is not saved; a guest still sees the page as it was.
    await form.getByRole("button", { name: "Предпросмотр" }).click()
    const preview = page.getByRole("dialog", { name: "Предпросмотр главной" })
    await expect(preview.getByText("Найди своего керамиста")).toBeVisible()
    await expect(preview.getByText("Почему выбирают EGG")).toBeVisible()
    await expect(preview.getByText("Присоединяйтесь к EGG")).toHaveCount(0)
    // The way out stays on the screen at the end of the page too.
    await preview.evaluate((dialog) => dialog.scrollTo(0, dialog.scrollHeight))
    await expect(preview.getByRole("button", { name: "Закрыть" })).toBeInViewport()
    await guest.goto("/")
    await expect(guest.getByRole("heading", { name: "Найди своего мастера", level: 1 })).toBeVisible()
    await preview.getByRole("button", { name: "Закрыть" }).click()
    await expect(preview).toBeHidden()

    // A link asks first while the texts are not saved; "no" keeps the page and the texts.
    const questions: string[] = []
    page.once("dialog", (dialog) => {
      questions.push(dialog.message())
      void dialog.dismiss()
    })
    await page.getByRole("navigation", { name: "Администрирование" }).getByRole("link", { name: "Люди" }).click()
    expect(questions).toEqual(["Изменения не сохранены. Уйти без сохранения?"])
    await expect(highlight).toHaveValue("керамиста")
    await expect(page).toHaveURL(/\/admin\/front-page$/)

    await form.getByRole("button", { name: "Сохранить" }).click()
    await expect(form.getByText("Сохранено.")).toBeVisible()
    await guest.reload()
    await expect(guest.getByRole("heading", { name: "Найди своего керамиста", level: 1 })).toBeVisible()
    await expect(guest.getByRole("heading", { name: "Присоединяйтесь к EGG" })).toHaveCount(0)
  } finally {
    // The other tests read the front page as it was.
    await page.goto("/admin/front-page")
    await form.getByRole("button", { name: "Вернуть исходные тексты" }).first().click()
    await form.getByLabel("Приглашение «Присоединяйтесь к EGG»").check()
    await form.getByRole("button", { name: "Сохранить" }).click()
    await expect(form.getByText("Сохранено.")).toBeVisible()
    await guest.context().close()
  }
  const anonymous = await Api.anonymous()
  expect(await anonymous.ok(anonymous.get("/front-page"))).toEqual({ hiddenSections: [] })
  await anonymous.dispose()
})

test("an administrator puts a category in order and hides it; what has it says so (ADR 0044)", async ({ page }) => {
  const creator = await prepareCreator("hidden", { publish: true })
  const admin = await adminApi()
  const name = `Скрытая ${creator.person.name}`
  const category = await admin.ok<{ id: string }>(admin.post("/admin/categories", { name }), 201)
  for (const child of ["Первая", "Вторая"]) await admin.ok(admin.post("/admin/categories", { name: child, parentId: category.id }), 201)
  await creator.api.ok(creator.api.put("/me/creator-profile", { displayName: creator.displayName, categoryId: category.id, tags: [], cityId: creator.cityId }))

  await signIn(page, ADMIN, "/admin/categories")
  await page.locator("summary", { hasText: name }).click()
  const children = page.getByRole("region", { name: `Подкатегории: ${name}` })
  await expect(children.getByRole("button", { name: "Выше: Первая" })).toBeDisabled()
  await children.getByRole("button", { name: "Выше: Вторая" }).click()
  await expect(children.getByRole("listitem").first()).toContainText("Вторая")
  await expect(children.getByRole("button", { name: "Ниже: Первая" })).toBeDisabled()
  await page.getByRole("button", { name: `Скрыть: ${name}` }).click()
  await expect(page.getByRole("button", { name: `Показать: ${name}` })).toBeVisible()

  // An old link with the category still filters, so the filters show it as the chosen one.
  await page.goto(`/creators?categoryId=${category.id}`)
  const chips = page.getByRole("navigation", { name: "Категории" }).filter({ visible: true })
  await expect(chips.getByRole("link", { name: "Категория из ссылки" })).toHaveAttribute("aria-current", "true")
  await expect(chips.getByRole("link", { name: "Все", exact: true })).not.toHaveAttribute("aria-current", "true")

  // The creator is told why the category of the showcase is not chosen for new works.
  const cabinet = await page.context().browser()!.newContext()
  const portfolio = await cabinet.newPage()
  await signIn(portfolio, creator.person, "/cabinet/portfolio")
  await expect(portfolio.getByText("Категорию вашей витрины больше нельзя выбрать для новых работ", { exact: false })).toBeVisible()
  await expect(portfolio.getByLabel("Категория", { exact: true })).toHaveValue("")
  await cabinet.close()
  await admin.dispose()
  await creator.api.dispose()
})
