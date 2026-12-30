import { expect, test } from "./support/test"
import { messagingIsOn, newPerson, ordersAreOn, prepareCreator, registerConfirmed, signIn } from "./support/world"

/** What is typed and not sent is there again after a closed window, a reload and a new sign-in, and only for the same person (ADR 0061). */
test("a message, an order and a listing that were not sent are there again, until the person signs out", async ({ page }) => {
  test.skip(!(await messagingIsOn()) || !(await ordersAreOn()), "messages or orders are off in this backend")
  const creator = await prepareCreator("drafts", { publish: true })
  const { items } = await creator.api.ok<{ items: { id: string }[] }>(creator.api.get(`/creators/${creator.creatorId}/listings`))
  const listing = `/listings/${items[0]!.id}`
  const buyer = newPerson("forgetful")
  await registerConfirmed(buyer)
  await signIn(page, buyer, listing)

  // A closed window.
  const order = page.getByRole("dialog", { name: "Заказать у мастера" })
  await page.getByRole("main").getByRole("button", { name: "Заказать" }).first().click()
  await order.getByLabel("Что нужно сделать").fill("Две синие кружки к празднику")
  await page.keyboard.press("Escape")
  await expect(order).toBeHidden()
  await page.getByRole("main").getByRole("button", { name: "Заказать" }).first().click()
  await expect(order.getByLabel("Что нужно сделать")).toHaveValue("Две синие кружки к празднику")
  await expect(order.getByText("Мы сохранили то, что вы не успели отправить.")).toBeVisible()

  // The errors stand at their fields, and a day that has passed is refused before it is sent.
  await order.getByLabel("Желаемая дата (необязательно)").fill("2020-01-01")
  await order.getByRole("button", { name: "Отправить запрос" }).click()
  await expect(order.getByText("Эта дата уже прошла.", { exact: false })).toBeVisible()
  await expect(order.getByLabel("Желаемая дата (необязательно)")).toHaveAttribute("aria-invalid", "true")
  // So is a slip of the finger in the year (ADR 0080).
  await order.getByLabel("Желаемая дата (необязательно)").fill("2062-01-01")
  await order.getByRole("button", { name: "Отправить запрос" }).click()
  await expect(order.getByText("Проверьте год", { exact: false })).toBeVisible()

  // A reload, and the end of the session: the person signs in again in the same tab.
  await page.context().clearCookies()
  await signIn(page, buyer, listing)
  await page.getByRole("main").getByRole("button", { name: "Заказать" }).first().click()
  await expect(order.getByLabel("Что нужно сделать")).toHaveValue("Две синие кружки к празднику")
  await order.getByRole("button", { name: "Начать заново" }).click()
  await expect(order.getByLabel("Что нужно сделать")).toHaveValue("")
  await page.keyboard.press("Escape")

  // A message to the master.
  await page.getByRole("main").getByRole("button", { name: "Написать" }).first().click()
  const letter = page.getByRole("dialog", { name: "Написать мастеру" })
  await letter.getByLabel("Напишите сообщение").fill("Здравствуйте, а можно")
  await page.reload()
  await page.getByRole("main").getByRole("button", { name: "Написать" }).first().click()
  await expect(letter.getByLabel("Напишите сообщение")).toHaveValue("Здравствуйте, а можно")
  await page.keyboard.press("Escape")
  expect(await page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith("egg-draft:")).length)).toBe(1)

  // Signing out leaves nothing behind.
  await page.getByRole("button", { name: /^(Меню аккаунта|Аккаунт|Мой аккаунт)/ }).first().click()
  await page.getByRole("menuitem", { name: "Выйти" }).click()
  await expect(page).toHaveURL(/\/$/)
  expect(await page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith("egg-draft:")).length)).toBe(0)
  await creator.api.dispose()
})

test("a listing and the profile that were not saved are there again, and what is saved leaves no draft", async ({ page }) => {
  const creator = await prepareCreator("unsaved", { publish: true })
  await signIn(page, creator.person, "/cabinet/listings")
  const dialog = page.getByRole("dialog")
  await page.getByRole("button", { name: "Добавить позицию" }).click()
  await dialog.getByLabel("Название").fill("Чайник с синей ручкой")
  await dialog.getByLabel("Категория").selectOption({ index: 1 })
  await page.keyboard.press("Escape")
  await page.reload()
  await page.getByRole("button", { name: "Добавить позицию" }).click()
  await expect(dialog.getByLabel("Название")).toHaveValue("Чайник с синей ручкой")
  await dialog.getByRole("button", { name: "Сохранить" }).click()
  await expect(dialog).toBeHidden()
  await page.getByRole("button", { name: "Добавить позицию" }).click()
  await expect(dialog.getByLabel("Название")).toHaveValue("")
  await page.keyboard.press("Escape")

  await page.goto("/cabinet/profile")
  const bio = page.getByLabel("О себе")
  const stored = await bio.inputValue()
  await bio.fill("Леплю посуду уже десять лет.")
  await page.goto("/cabinet/listings")
  await page.goto("/cabinet/profile")
  await expect(bio).toHaveValue("Леплю посуду уже десять лет.")
  await page.getByRole("button", { name: "Начать заново" }).click()
  await expect(bio).toHaveValue(stored)
  await creator.api.dispose()
})
