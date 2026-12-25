import { expect, test } from "@playwright/test"
import { foundListing } from "./support/catalog"
import { ADMIN, prepareCreator, signIn } from "./support/world"

// ADR 0023 (AC-50..52 in the part of the web): the features of categories from the list of the administrator.

test("a master chooses a feature of a listing in the cabinet, and a buyer finds it by that feature with its count", async ({ page }) => {
  const creator = await prepareCreator("features", { publish: true })
  await signIn(page, creator.person, "/cabinet/listings")

  // The listing of the master is a ready product in the first category (Тату): "Часть тела" is for every type, "Размер" for services only.
  const row = page.getByRole("listitem").filter({ hasText: creator.listingTitle })
  await row.getByRole("button", { name: "Изменить", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "Изменить позицию" })
  await expect(dialog.getByRole("group", { name: "Часть тела" })).toBeVisible()
  await expect(dialog.getByLabel("Размер")).toHaveCount(0)
  await dialog.getByRole("checkbox", { name: "Рука" }).check()
  await dialog.getByRole("button", { name: "Сохранить" }).click()
  await expect(dialog).toBeHidden()

  // The page of the listing names the feature; the catalog filters and counts by it.
  await page.goto(`/listings?q=${encodeURIComponent(creator.person.name)}`)
  await page.getByRole("article").filter({ hasText: creator.listingTitle }).getByRole("link", { name: creator.listingTitle }).click()
  await expect(page.getByText("Часть тела")).toBeVisible()
  await expect(page.getByText("Рука", { exact: true })).toBeVisible()

  await page.goto(`/listings?q=${encodeURIComponent(creator.person.name)}`)
  const sidebar = page.getByRole("complementary", { name: "Фильтры" })
  await sidebar.getByRole("link", { name: "Тату", exact: true }).click()
  await expect(sidebar.getByText("Тату: характеристики")).toBeVisible()
  const arm = sidebar.getByRole("navigation", { name: "Часть тела" }).getByRole("link", { name: /^Рука/ })
  await expect(arm).toContainText(/\(\d+\)/)
  await arm.click()
  await expect(page).toHaveURL(/option=/)
  await expect(page.getByRole("link", { name: "Убрать фильтр: Часть тела: Рука" })).toBeVisible()
  await expect(foundListing(page, creator.listingTitle)).toBeVisible()
  // With "Рука" off, another body part alone leaves the listing out; with both ("or" inside a feature) it is back.
  await page.getByRole("link", { name: "Убрать фильтр: Часть тела: Рука" }).click()
  await expect(page).not.toHaveURL(/option=/)
  await sidebar.getByRole("navigation", { name: "Часть тела" }).getByRole("link", { name: /^Спина/ }).click()
  await expect(page.getByRole("link", { name: "Убрать фильтр: Часть тела: Спина" })).toBeVisible()
  await expect(foundListing(page, creator.listingTitle)).toHaveCount(0)
  await sidebar.getByRole("navigation", { name: "Часть тела" }).getByRole("link", { name: /^Рука/ }).click()
  await expect(page.getByRole("link", { name: "Убрать фильтр: Часть тела: Рука" })).toBeVisible()
  await expect(foundListing(page, creator.listingTitle)).toBeVisible()
})

test("the administrator adds a feature and an option and sends the feature to the archive", async ({ page }) => {
  const name = `Проба ${Date.now()}`
  await signIn(page, ADMIN, "/admin/categories")
  await expect(page.getByRole("heading", { name: "Категории", level: 1 })).toBeVisible()

  const other = page.locator("details").filter({ hasText: "Другое" })
  await other.locator("summary").click()
  const form = other.getByRole("form", { name: "Новая характеристика: Другое" })
  await form.getByLabel("Название характеристики").fill(name)
  await form.getByRole("button", { name: "Добавить" }).click()
  const card = other.getByRole("listitem").filter({ has: page.getByRole("heading", { name }) })
  await expect(card).toBeVisible()

  await card.getByLabel(`Новый вариант: ${name}`).fill("Первый")
  await card.getByRole("button", { name: "Добавить" }).click()
  await expect(card.getByRole("list", { name: `Варианты: ${name}` })).toContainText("Первый")
  // The same name in any case is refused.
  await card.getByLabel(`Новый вариант: ${name}`).fill("первый")
  await card.getByRole("button", { name: "Добавить" }).click()
  await expect(card.getByText("Такое название уже есть.")).toBeVisible()

  await card.getByRole("button", { name: "В архив" }).first().click()
  await expect(card.getByText("в архиве").first()).toBeVisible()
})

test("the administrator adds a category, and a hidden one stays with the master who has it (ADR 0044)", async ({ page, browser }) => {
  const name = `Каллиграфия ${Date.now()}`
  await signIn(page, ADMIN, "/admin/categories")
  const form = page.getByRole("form", { name: "Новая категория", exact: true })
  // The same name in any case is refused.
  await form.getByRole("textbox").fill("тату")
  await form.getByRole("button", { name: "Добавить" }).click()
  await expect(form.getByText("Такое название уже есть.")).toBeVisible()
  await form.getByRole("textbox").fill(name)
  await form.getByRole("button", { name: "Добавить" }).click()

  const card = page.locator("details").filter({ hasText: name })
  await card.locator("summary").click()
  await card.getByRole("textbox", { name: `Новая подкатегория: ${name}` }).fill("Вывески")
  await card.getByRole("form", { name: `Новая подкатегория: ${name}` }).getByRole("button", { name: "Добавить" }).click()
  await expect(card.getByRole("region", { name: `Подкатегории: ${name}` }).getByRole("listitem")).toContainText("Вывески")

  // A master chooses it, then the administrator hides it.
  const creator = await prepareCreator("category")
  const mine = await (await browser.newContext()).newPage()
  await signIn(mine, creator.person, "/cabinet/profile")
  await mine.getByLabel("Категория").selectOption({ label: name })
  await mine.getByRole("button", { name: "Сохранить" }).click()
  await expect(mine.getByText("Сохранено.")).toBeVisible()
  await card.getByRole("button", { name: "Скрыть" }).first().click()
  await expect(card.locator("summary").getByText("скрыта")).toBeVisible()

  // The form of the master still has it and saves; the others are not offered it.
  await mine.reload()
  await expect(mine.getByLabel("Категория").locator("option:checked")).toHaveText(name)
  await mine.getByLabel("О себе").fill("Пишу вывески кистью.")
  await mine.getByRole("button", { name: "Сохранить" }).click()
  await expect(mine.getByText("Сохранено.")).toBeVisible()
  const categories = await creator.api.ok<{ items: { name: string }[] }>(creator.api.get("/categories"))
  expect(categories.items.map((category) => category.name)).not.toContain(name)
  await mine.context().close()
  await creator.api.dispose()
})
