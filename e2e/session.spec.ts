import { expect, test } from "@playwright/test"
import { linkTo, waitForMail } from "./support/mail"
import { newPerson, ordersAreOn, prepareCreator, registerConfirmed, signIn } from "./support/world"

// The session is one for all tabs of a browser, while what is on the screen and in the memory of a tab is not (review of 2026-12-24).
test.describe("a browser that more than one person uses", () => {
  test("a sign-out that the server did not make is told, and the person stays signed in", async ({ page }) => {
    const person = newPerson("stays")
    await registerConfirmed(person)
    await signIn(page, person, "/cabinet")

    await page.route("**/api/v1/auth/logout", (route) => route.abort())
    await page.getByRole("button", { name: "Меню аккаунта" }).click()
    await page.getByRole("menuitem", { name: "Выйти" }).click()
    await expect(page.getByText("Выйти не получилось, вы всё ещё в аккаунте.", { exact: false })).toBeVisible()
    await expect(page.getByRole("button", { name: "Меню аккаунта" })).toBeVisible()

    await page.unroute("**/api/v1/auth/logout")
    // On a short phone the button is in sight without scrolling the links above it.
    await page.setViewportSize({ width: 375, height: 600 })
    await page.getByRole("button", { name: "Открыть меню" }).click()
    await expect(page.getByRole("button", { name: "Выйти" })).toBeInViewport({ ratio: 1 })
    await page.getByRole("button", { name: "Выйти" }).click()
    await expect(page).toHaveURL(/\/$/)
    await page.goto("/cabinet")
    await expect(page).toHaveURL(/\/login/)
  })

  test("another tab loses the pages of the last person and never saves them for the next one", async ({ page, context }) => {
    const [first, second] = [await prepareCreator("tab-first"), await prepareCreator("tab-second")]
    await signIn(page, first.person, "/cabinet/profile")
    const other = await context.newPage()
    await other.goto("/cabinet/profile")
    await expect(other.getByLabel("Название витрины")).toHaveValue(first.displayName)
    await other.getByLabel("О себе").fill("Набрано первым мастером, но не сохранено.")

    await page.getByRole("button", { name: "Меню аккаунта" }).click()
    await page.getByRole("menuitem", { name: "Выйти" }).click()
    await expect(page).toHaveURL(/\/$/)
    await expect(other).toHaveURL(/\/login/)

    await signIn(page, second.person, "/cabinet/profile")
    await expect(page.getByLabel("Название витрины")).toHaveValue(second.displayName)
    await other.goto("/cabinet/profile")
    await expect(other.getByLabel("Название витрины")).toHaveValue(second.displayName)
    await expect(other.getByLabel("О себе")).toHaveValue("Посуда на гончарном круге.")
  })
})

test("the letter of the confirmation leads back to the order the person registered for", async ({ page, context }) => {
  test.skip(!(await ordersAreOn()), "orders are off in this backend")
  const creator = await prepareCreator("ordered", { publish: true })
  const { items } = await creator.api.ok<{ items: { id: string }[] }>(creator.api.get(`/creators/${creator.creatorId}/listings`))
  const address = `/listings/${items[0]!.id}`
  const buyer = newPerson("newcomer")

  await page.goto(address)
  await page.getByRole("link", { name: "Заказать" }).click()
  await page.getByRole("link", { name: "Зарегистрироваться" }).click()
  await page.getByLabel("Имя").fill(buyer.name)
  await page.getByLabel("Почта").fill(buyer.email)
  await page.getByLabel("Пароль").fill(buyer.password)
  await page.getByRole("checkbox", { name: /Я принимаю/ }).click()
  await page.getByRole("checkbox", { name: /18 лет/ }).click()
  await page.getByRole("button", { name: "Создать аккаунт" }).click()
  await expect(page).toHaveURL(/\/verify-email\?returnTo=/)

  // Without a confirmed address the form says so and leads to the confirmation instead of refusing what was written.
  await page.goto(address)
  await page.getByRole("button", { name: "Заказать" }).click()
  const dialog = page.getByRole("dialog", { name: "Заказать у мастера" })
  await expect(dialog.getByText("сначала подтвердите адрес почты", { exact: false })).toBeVisible()
  await expect(dialog.getByRole("button", { name: "Отправить запрос" })).toHaveCount(0)
  await dialog.getByRole("link", { name: "Подтвердить почту" }).click()
  await expect(page).toHaveURL(/\/verify-email\?returnTo=/)

  // The letter knows nothing of the order: the browser does.
  const fromMail = await context.newPage()
  await fromMail.goto(linkTo(await waitForMail(buyer.email, /Подтвердите/), "/verify-email"))
  await expect(fromMail.getByText("Адрес почты подтверждён.")).toBeVisible()
  await fromMail.getByRole("link", { name: "Продолжить" }).click()
  await expect(fromMail).toHaveURL(new RegExp(address))
  await expect(fromMail.getByRole("dialog", { name: "Заказать у мастера" }).getByLabel("Что нужно сделать")).toBeVisible()
})

test("a session that ended in the middle of work asks to sign in and leads back to the page", async ({ page, context }) => {
  const creator = await prepareCreator("ended")
  await signIn(page, creator.person, "/cabinet/profile")
  const about = page.getByLabel("О себе")
  await expect(about).toHaveValue("Посуда на гончарном круге.")
  await about.fill("Посуда и плитка на гончарном круге.")

  await context.clearCookies()
  await page.getByRole("button", { name: "Сохранить" }).click()
  await expect(page).toHaveURL(/\/login\?returnTo=%2Fcabinet%2Fprofile/)
  await page.getByLabel("Почта").fill(creator.person.email)
  await page.getByLabel("Пароль").fill(creator.person.password)
  await page.getByRole("button", { name: "Войти" }).click()
  await expect(page).toHaveURL(/\/cabinet\/profile$/)
  // What was typed is a draft of this browser (ADR 0061).
  await expect(page.getByLabel("О себе")).toHaveValue("Посуда и плитка на гончарном круге.")
  await creator.api.dispose()
})
