import { type Page, expect, test } from "@playwright/test"
import { GENERAL, TEMPLATES } from "../lib/calculator-templates"
import { BASE_URL, prepareCreator, signIn } from "./support/world"

/** Takes the general template and saves it with the sums it came with. */
async function saveGeneral(page: Page) {
  await page.getByRole("button", { name: /Любая работа/ }).click()
  await page.getByRole("button", { name: "Сохранить калькулятор" }).click()
  await page.getByRole("button", { name: "Сохранить с этими ценами" }).click()
  await expect(page.getByText("Калькулятор сохранён")).toBeVisible()
}

const priceField = (page: Page, name: string) => page.getByRole("group", { name }).getByLabel("Цена, ₽")

// AC-46 and AC-75 in the part of the web client, and the front page as a board of works (ADR 0018).
test.describe("the price calculator", () => {
  test("a creator sets it in the cabinet and a visitor counts a price on the showcase (AC-46)", async ({ page, browser }) => {
    const creator = await prepareCreator("calc", { publish: true })
    await signIn(page, creator.person, "/cabinet/calculator")
    await expect(page.getByRole("heading", { name: "Калькулятор цены" })).toBeVisible()

    await saveGeneral(page)

    const guest = await browser.newPage({ baseURL: BASE_URL })
    await guest.goto(`/creators/${creator.creatorId}`)
    // The calculator is a tab further down; the button of the header opens it.
    await guest.getByRole("link", { name: "Рассчитать стоимость" }).click()
    await expect(guest.getByRole("tab", { name: "Калькулятор" })).toHaveAttribute("aria-selected", "true")
    await expect(guest.getByText(/≈/)).toContainText(/1[\s  ]000/)

    await guest.getByText("Сложная", { exact: true }).click()
    await expect(guest.getByText(/≈/)).toContainText(/2[\s  ]000/)

    // A listing of the master leads to the calculator too.
    const listings = (await (await creator.api.get(`/creators/${creator.creatorId}/listings`)).json()) as { items: { id: string }[] }
    await guest.goto(`/listings/${listings.items[0]!.id}`)
    await guest.getByRole("link", { name: "Рассчитать стоимость" }).click()
    await expect(guest).toHaveURL(new RegExp(`/creators/${creator.creatorId}#calculator$`))
    await expect(guest.getByRole("tab", { name: "Калькулятор" })).toHaveAttribute("aria-selected", "true")
    await guest.close()
  })

  test("a formula that does not read is shown at once and refused on save (AC-46)", async ({ page }) => {
    const creator = await prepareCreator("calc-bad", { publish: true })
    await signIn(page, creator.person, "/cabinet/calculator")

    await page.getByRole("button", { name: /Любая работа/ }).click()
    // The formula is folded: a master with a template does not need it.
    await expect(page.getByLabel("Формула цены")).toBeHidden()
    await page.getByText("Как считается стоимость").click()
    await priceField(page, "Цена за единицу").fill("700")
    await page.getByLabel("Формула цены").fill("amount *")
    await expect(page.getByText("Формулу не удалось прочитать")).toBeVisible()
    await page.getByRole("button", { name: "Сохранить калькулятор" }).click()
    await expect(page.getByText("Проверьте поля, отмеченные красным.")).toBeVisible()
    await expect(page.getByLabel("Формула цены")).toBeFocused()

    const guest = await page.context().browser()!.newPage({ baseURL: BASE_URL })
    await guest.goto(`/creators/${creator.creatorId}`)
    await expect(guest.getByRole("tab", { name: "Калькулятор" })).toHaveCount(0)
    await guest.close()
  })

  test("a creator removes the calculator and the tab is gone (AC-46)", async ({ page }) => {
    const creator = await prepareCreator("calc-off", { publish: true })
    await signIn(page, creator.person, "/cabinet/calculator")
    await saveGeneral(page)

    await page.getByRole("button", { name: "Убрать калькулятор" }).click()
    await page.getByRole("button", { name: "Да, убрать" }).click()
    await expect(page.getByText("Калькулятор убран с витрины.")).toBeVisible()
    await expect(page.getByRole("heading", { name: "С чего начать" })).toBeVisible()

    await page.goto(`/creators/${creator.creatorId}`)
    await expect(page.getByRole("tab", { name: "Калькулятор" })).toHaveCount(0)
    await expect(page.getByRole("link", { name: "Рассчитать стоимость" })).toHaveCount(0)
    await expect(page.getByRole("tab", { name: "Портфолио" })).toBeVisible()
  })

  test("a master takes the template of the own category and sets the prices, a visitor counts with them (AC-75)", async ({ page, browser }) => {
    const creator = await prepareCreator("calc-tpl", { publish: true })
    await signIn(page, creator.person, "/cabinet/calculator")

    const templates = page.getByRole("region", { name: "С чего начать" }).getByRole("listitem")
    await expect(templates.first()).toContainText("Ваша категория")
    const own = (await templates.first().getByRole("button").innerText()).split("\n")[0]!
    await templates.first().getByRole("button").click()
    await expect(page.getByText(`Шаблон «${own}» готов`)).toBeVisible()
    await expect(page.getByRole("heading", { name: "Ваши цены" })).toBeFocused()

    // The sums of a template are examples: they are not saved by an oversight.
    await page.getByRole("button", { name: "Сохранить калькулятор" }).click()
    await expect(page.getByText("Цены остались как в шаблоне")).toBeVisible()
    await page.getByRole("button", { name: "Изменить цены" }).click()

    // An emptied price is asked for, not taken for zero.
    const price = page.getByLabel("Цена, ₽").first()
    await price.fill("")
    await page.getByRole("button", { name: "Сохранить калькулятор" }).click()
    await expect(page.getByText("Введите число.")).toBeVisible()
    await expect(price).toBeFocused()
    await price.fill("90000")
    await page.getByRole("button", { name: "Сохранить калькулятор" }).click()
    await expect(page.getByText("Калькулятор сохранён")).toBeVisible()
    const shown = await page.getByRole("region", { name: "Ваши цены" }).locator("strong").innerText()

    const guest = await browser.newPage({ baseURL: BASE_URL })
    await guest.goto(`/creators/${creator.creatorId}`)
    await guest.getByRole("link", { name: "Рассчитать стоимость" }).click()
    await expect(guest.getByText(/≈/)).toHaveText(shown)
    // The handle of a slider says what it sets and in which units (ADR 0061).
    const slider = guest.getByRole("slider").first()
    await expect(slider).toHaveAccessibleName(/\S/)
    await expect(slider).toHaveAttribute("aria-valuetext", /\d/)
    await guest.close()

    // The price is there after a reload, in its own field.
    await page.reload()
    await expect(price).toHaveValue("90000")
  })

  test("another template replaces the calculator only when it is saved, and the former one can be put back (AC-75)", async ({ page }) => {
    const creator = await prepareCreator("calc-swap", { publish: true })
    await creator.api.ok(creator.api.put("/me/calculator", { ...GENERAL.calculator, title: "Моя цена" }), 200)
    await signIn(page, creator.person, "/cabinet/calculator")
    await expect(page.getByLabel("Заголовок")).toHaveValue("Моя цена")

    // A question is a line until it is opened; a refused save opens it again at the field.
    const level = page.getByRole("group", { name: "Вопрос 2" })
    await expect(level).toContainText("Простая (1), Средняя (1,5), Сложная (2)")
    await expect(level.getByLabel("Вариант 1", { exact: true })).toBeHidden()
    await level.getByText("Сложность", { exact: true }).click()
    await level.getByLabel("Число").first().fill("")
    await level.getByText("Сложность", { exact: true }).click()
    await expect(level.getByLabel("Вариант 1", { exact: true })).toBeHidden()
    await page.getByRole("button", { name: "Сохранить калькулятор" }).click()
    await expect(level.getByLabel("Число").first()).toBeFocused()
    await level.getByLabel("Число").first().fill("1")

    // A question that is added comes open, and nothing depends on it yet.
    await page.getByRole("button", { name: "Добавить ползунок" }).click()
    await expect(page.getByRole("group", { name: "Вопрос 3" })).toContainText("Ответ пока не влияет на стоимость")
    await page.getByRole("group", { name: "Вопрос 3" }).getByRole("button", { name: "Убрать вопрос" }).click()
    await expect(page.getByRole("group", { name: "Вопрос 3" })).toHaveCount(0)

    await page.getByRole("button", { name: "Взять другой шаблон" }).click()
    await page.getByRole("region", { name: "Другой шаблон" }).getByRole("listitem").first().getByRole("button").click()
    await expect(page.getByText("посетители видят прежний калькулятор")).toBeVisible()
    await expect(page.getByLabel("Заголовок")).toHaveValue("Рассчитайте стоимость")

    await page.getByRole("button", { name: "Вернуть прежний" }).click()
    await expect(page.getByLabel("Заголовок")).toHaveValue("Моя цена")
    const stored = await creator.api.ok<{ title: string }>(creator.api.get("/me/calculator"), 200)
    expect(stored.title).toBe("Моя цена")
  })

  test("the server takes every template as it is (AC-75)", async () => {
    const creator = await prepareCreator("calc-all")
    for (const { slug, calculator } of [GENERAL, ...TEMPLATES]) {
      const answer = await creator.api.put("/me/calculator", calculator)
      expect(answer.status(), `${slug}: ${await answer.text()}`).toBe(200)
      expect(await answer.json(), `${slug}`).toEqual(calculator)
    }
  })

  test("every template belongs to a category of the list (AC-75)", async () => {
    const creator = await prepareCreator("calc-cat")
    const { items } = await creator.api.ok<{ items: { slug: string }[] }>(creator.api.get("/categories"), 200)
    const slugs = TEMPLATES.map(({ slug }) => slug)
    expect(items.map(({ slug }) => slug)).toEqual(expect.arrayContaining(slugs))
  })
})

test.describe("the gallery", () => {
  test("is a board of works, and a work opens large with the way to its showcase (ADR 0035)", async ({ page }) => {
    const creator = await prepareCreator("front", { publish: true })

    // The board used to be the front page (ADR 0018); it lives at /gallery since the front page is the landing (start.spec.ts).
    await page.goto("/gallery")
    await expect(page.getByRole("heading", { name: "Фотогалерея", level: 1 })).toBeVisible()
    await expect(page.getByRole("navigation", { name: "Категории" })).toBeVisible()
    const tile = page.locator(`a[href="/creators/${creator.creatorId}"]`).first()
    await expect(tile).toBeVisible()
    await tile.click()
    await page.getByRole("dialog").getByRole("link", { name: "Витрина мастера" }).click()
    await expect(page).toHaveURL(new RegExp(`/creators/${creator.creatorId}$`))
  })
})
