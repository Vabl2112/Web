import { expect, test } from "@playwright/test"
import { heavyPng, solidPng } from "./support/image"
import { Api, adminApi, newPerson, prepareCreator, registerConfirmed, signIn } from "./support/world"

// AC-13, AC-14, AC-16 and AC-42 in the part of the web client.
test.describe("the cabinet of a creator", () => {
  test("a person becomes a creator, fills the showcase and sends it to review (AC-13, AC-14)", async ({ page }) => {
    const person = newPerson("cabinet")
    await registerConfirmed(person)
    await signIn(page, person, "/cabinet")

    // The showcase is created with its name, first the name of the account, and its category (ADR 0041).
    await expect(page.getByLabel("Название витрины")).toHaveValue(person.name)
    await page.getByLabel("Название витрины").fill(`Студия ${person.name}`)
    await page.getByLabel("Категория").selectOption({ index: 1 })
    await page.getByRole("button", { name: "Создать витрину" }).click()

    // The overview leads on: the steps name exactly what is missing, the place first, and the submission waits (AC-14).
    const steps = page.getByRole("region", { name: "Как открыть витрину" })
    await expect(steps.getByRole("listitem").nth(0)).toContainText("Укажите свой город или отметьте, что работаете по всей стране")
    await expect(steps).toContainText("Добавьте не менее трёх работ в портфолио")
    await expect(steps).toContainText("Добавьте хотя бы одну позицию")
    await expect(steps).not.toContainText("Укажите название витрины")
    await expect(steps).toContainText("Сделано 0 из 3")
    await expect(page.getByRole("button", { name: "Отправить на проверку" })).toBeDisabled()
    // Until the showcase is out the menu has only what a new master fills.
    const sections = page.getByRole("navigation", { name: "Разделы кабинета" })
    await expect(sections.getByRole("link", { name: "Обзор" })).toHaveAttribute("aria-current", "page")
    await expect(sections.getByRole("link", { name: "Портфолио" })).toBeVisible()
    await expect(sections.getByRole("link", { name: "Посты" })).toHaveCount(0)
    await expect(sections.getByRole("link", { name: "Статистика" })).toHaveCount(0)

    await steps.getByRole("link", { name: "Заполнить профиль" }).click()
    await expect(page).toHaveURL(/\/cabinet\/profile$/)
    await page.getByLabel("О себе").fill("Делаю вещи руками.")
    await page.getByLabel("Теги").fill("кружки, ручная работа")
    // One of the two (ADR 0065); «В своём городе» without a city is not saved.
    await page.getByRole("radio", { name: "В своём городе" }).click()
    await page.getByRole("button", { name: "Сохранить" }).click()
    await expect(page.getByText("Найдите свой город и выберите его из списка.")).toBeVisible()
    await page.getByRole("radio", { name: "Работаю по всей стране" }).click()
    await page.getByRole("button", { name: "Сохранить" }).click()
    await expect(page.getByText("Сохранено.")).toBeVisible()

    await page.goto("/cabinet/listings")
    await page.getByRole("button", { name: "Добавить позицию" }).click()
    const dialog = page.getByRole("dialog")
    await dialog.getByLabel("Название").fill("Кружка ручной работы")
    await dialog.getByLabel("Категория").selectOption({ index: 1 })
    // A ready product has a price of its own, the other types a price they start from (ADR 0037).
    await dialog.getByLabel("Тип").selectOption("READY_PRODUCT")
    await expect(dialog.getByLabel("Цена, ₽")).toBeVisible()
    await dialog.getByLabel("Тип").selectOption("SERVICE")
    await dialog.getByLabel("Цена от, ₽").fill("2 500")
    // The photos are chosen in the form, several at once, and stored with it (ADR 0061).
    await dialog.locator('input[type="file"]').setInputFiles([solidPng("mug", [47, 111, 143]), solidPng("handle", [143, 111, 47])])
    await expect(dialog.getByRole("list", { name: "Выбранные фото" }).getByRole("listitem")).toHaveCount(2)
    await dialog.getByRole("button", { name: "Сохранить" }).click()
    await expect(dialog).toBeHidden()
    const row = page.getByRole("main").getByRole("listitem").filter({ hasText: "Кружка ручной работы" })
    await expect(row).toContainText("от 2 500 ₽")
    await expect(row).toContainText("2 фото, 2 на проверке")
    await row.getByRole("button", { name: "Изменить", exact: true }).click()
    await dialog.getByRole("button", { name: "Удалить фото 2 позиции" }).click()
    await dialog.getByRole("button", { name: "Сохранить" }).click()
    await expect(row).toContainText("1 фото, 1 на проверке")

    // Three works at once, with the category of the showcase; each gets its title later (ADR 0041).
    await page.goto("/cabinet/portfolio")
    const colors: [number, number, number][] = [[143, 47, 79], [79, 143, 47], [143, 111, 47]]
    const works = page.locator('input[type="file"]').first()
    // It stands there from the first HTML on, switched off until the code of the page arrives (ADR 0067).
    await expect(works).toBeEnabled()
    await works.setInputFiles(colors.map((color, index) => solidPng(`work${index}`, color)))
    await expect(page.getByRole("list", { name: "Выбранные изображения" }).getByRole("listitem")).toHaveCount(3)
    await expect(page.getByLabel("Категория", { exact: true })).not.toHaveValue("")
    await expect(page.getByLabel("Название")).toHaveCount(0)
    await page.getByRole("button", { name: "Добавить", exact: true }).click()
    await expect(page.locator("main ul img")).toHaveCount(3)
    await expect(page.getByRole("list", { name: "Выбранные изображения" })).toHaveCount(0)

    await page.goto("/cabinet")
    await expect(steps).toContainText("Сделано 3 из 3")
    await expect(steps.getByRole("listitem").nth(0)).toContainText("Название, категория и город (сделано)")
    await expect(steps).toContainText(/Студия .* · по всей стране/)
    await expect(page.getByText("Всё готово: витрину можно отправить на проверку.")).toBeVisible()
    await page.getByRole("button", { name: "Отправить на проверку" }).click()
    await expect(page.getByText("Витрина на проверке")).toBeVisible()

    // The content waits for the moderators: the showcase is not public yet.
    const anonymous = await Api.anonymous()
    const creator = await Api.login(person.email, person.password)
    const mine = await creator.ok<{ id: string; status: string }>(creator.get("/me/creator-profile"))
    expect(mine.status).toBe("PENDING_REVIEW")
    expect((await anonymous.get(`/creators/${mine.id}`)).status()).toBe(404)
    // Leaves the queue as it was: on a database that is used again it would grow past its first page.
    const admin = await adminApi()
    await admin.ok(admin.post(`/admin/creators/${mine.id}/reject`, { reason: "The end of the test." }), 200)
    await Promise.all([anonymous.dispose(), creator.dispose(), admin.dispose()])
  })

  test("an image of 9.9 MB is accepted and one of 10.5 MB is refused as a problem document (AC-42)", async () => {
    const person = newPerson("upload")
    await registerConfirmed(person)
    const api = await Api.login(person.email, person.password)
    await api.ok(api.post("/me/creator-profile", {}), 201)

    const accepted = await api.uploadRaw(heavyPng("big", 9.9))
    expect(accepted.status(), await accepted.text()).toBe(201)

    const refused = await api.uploadRaw(heavyPng("huge", 10.5))
    expect(refused.status()).toBe(413)
    expect(refused.headers()["content-type"]).toContain("application/problem+json")
    expect(await refused.json()).toMatchObject({ status: 413 })
    await api.dispose()
  })

  test("a new avatar does not take along what is typed and not saved, and hiding a listing does not undo a change made elsewhere", async ({ page }) => {
    const creator = await prepareCreator("careful")
    await signIn(page, creator.person, "/cabinet/profile")
    await page.getByLabel("О себе").fill("Недописанный тек")
    await page.locator('input[type="file"]').first().setInputFiles(solidPng("avatar", [20, 90, 160]))
    await expect(page.getByText("Новый аватар отправлен на проверку.")).toBeVisible()
    await expect(page.getByLabel("О себе")).toHaveValue("Недописанный тек")
    const profile = await creator.api.ok<{ bio?: string }>(creator.api.get("/me/creator-profile"))
    expect(profile.bio).toBe("Посуда на гончарном круге.")

    await page.goto("/cabinet/listings")
    await expect(page.getByRole("heading", { name: creator.listingTitle })).toBeVisible()
    const { items } = await creator.api.ok<{ items: { id: string; category: { id: string } }[] }>(creator.api.get("/me/listings"))
    const listing = items[0]!
    const changed = { title: "Кружка с новой ценой", description: "Гончарная кружка.", categoryId: listing.category.id, priceFromMinor: 310000, deliveryAvailable: false, inStock: true }
    await creator.api.ok(creator.api.put(`/me/listings/${listing.id}`, changed), 200)
    await page.getByRole("button", { name: "Ещё", exact: true }).click()
    await page.getByRole("menuitem", { name: "Скрыть из каталога" }).click()
    await expect(page.getByText("Скрыта", { exact: true })).toBeVisible()
    await expect(page.getByRole("heading", { name: "Кружка с новой ценой" })).toBeVisible()
    const stored = await creator.api.ok<{ status: string; priceFromMinor?: number }>(creator.api.get(`/me/listings/${listing.id}`))
    expect(stored).toMatchObject({ status: "HIDDEN", priceFromMinor: 310000 })
  })

  test("a creator changes the title of a work in a window, and the change is stored", async ({ page }) => {
    const creator = await prepareCreator("edit")
    await signIn(page, creator.person, "/cabinet/portfolio")

    await page.getByRole("button", { name: "Изменить" }).first().click()
    const dialog = page.getByRole("dialog", { name: "Изменить работу" })
    // The window starts with what the work has: the category is chosen, the title is empty.
    await expect(dialog.getByLabel("Категория", { exact: true })).not.toHaveValue("")
    await expect(dialog.getByLabel("Название")).toHaveValue("")
    await dialog.getByLabel("Название").fill("Серия «Синяя глазурь»")
    await dialog.getByRole("button", { name: "Сохранить" }).click()
    await expect(dialog).toBeHidden()
    await expect(page.getByText("Серия «Синяя глазурь»")).toBeVisible()

    const stored = await creator.api.ok<{ items: { title?: string }[] }>(creator.api.get("/me/portfolio-items"))
    expect(stored.items.map((item) => item.title)).toContain("Серия «Синяя глазурь»")
  })
})

test.describe("the menu of the cabinet", () => {
  test("is a side menu in groups on a wide screen and opens under the name of the current section on a phone", async ({ page }) => {
    const creator = await prepareCreator("menu", { publish: true })
    await signIn(page, creator.person, "/cabinet/statistics")
    const sections = page.getByRole("navigation", { name: "Разделы кабинета" })
    const current = sections.getByRole("link", { name: "Статистика" })
    await expect(current).toHaveAttribute("aria-current", "page")
    // On a wide screen the sections stand one under another, the showcase and the account under their titles.
    const overview = await sections.getByRole("link", { name: "Обзор" }).boundingBox()
    const statistics = await current.boundingBox()
    expect(statistics!.x).toBe(overview!.x)
    expect(statistics!.y).toBeGreaterThan(overview!.y)
    await expect(sections.getByText("Аккаунт")).toBeVisible()

    // On a phone the menu is closed, and its button says where the person is (ADR 0061).
    await page.setViewportSize({ width: 375, height: 812 })
    await page.reload()
    const button = page.getByRole("button", { name: "Раздел: Статистика" })
    await expect(button).toHaveAttribute("aria-expanded", "false")
    await expect(sections).toBeHidden()
    await button.click()
    await expect(current).toHaveAttribute("aria-current", "page")
    for (const name of ["Обзор", "Позиции", "Настройки"]) await expect(sections.getByRole("link", { name })).toBeInViewport({ ratio: 1 })
    await sections.getByRole("link", { name: "Позиции" }).click()
    await expect(page).toHaveURL(/\/cabinet\/listings$/)
    await expect(sections).toBeHidden()
    await expect(page.getByRole("button", { name: "Раздел: Позиции" })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth), "nothing is wider than the phone").toBeLessThanOrEqual(375)
    await creator.api.dispose()
  })
})

test.describe("the cabinet of a buyer", () => {
  test("has the subscriptions, the settings and the way to become a master, and none of the sections of a showcase", async ({ page }) => {
    const creator = await prepareCreator("followed", { publish: true })
    const buyer = newPerson("follower")
    await registerConfirmed(buyer)
    await signIn(page, buyer, "/cabinet/subscriptions")

    const sections = page.getByRole("navigation", { name: "Разделы кабинета" })
    await expect(sections.getByRole("link", { name: "Подписки" })).toHaveAttribute("aria-current", "page")
    await expect(sections.getByRole("link", { name: "Настройки" })).toBeVisible()
    await expect(sections.getByRole("link", { name: "Стать мастером" })).toBeVisible()
    await expect(sections.getByRole("link", { name: "Профиль" })).toHaveCount(0)
    await expect(page.getByText("Вы пока ни на кого не подписаны.", { exact: false })).toBeVisible()
    // The cabinet has the footer of the site, as the other pages do.
    await expect(page.getByRole("contentinfo")).toBeVisible()

    await page.goto(`/creators/${creator.creatorId}`)
    await page.getByRole("button", { name: "Подписаться" }).click()
    await expect(page.getByRole("button", { name: "Вы подписаны" })).toBeVisible()

    await page.goto("/cabinet/subscriptions")
    await expect(page.getByRole("main").getByRole("link", { name: creator.displayName })).toBeVisible()
    await expect(page.getByRole("button", { name: "Вы подписаны" })).toBeVisible()

    await sections.getByRole("link", { name: "Стать мастером" }).click()
    await expect(page.getByRole("heading", { name: "Станьте мастером" })).toBeVisible()
    await creator.api.dispose()
  })
})
