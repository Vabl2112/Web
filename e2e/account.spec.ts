import { expect, test } from "./support/test"
import { waitForMail } from "./support/mail"
import { Api, PASSWORD, boardIsOn, messagingIsOn, newPerson, prepareCreator, registerConfirmed, signIn } from "./support/world"

const NEW_PASSWORD = "a brand new passphrase"

// The page "Настройки" of the cabinet: the settings of the letters and, in the part of the web client, AC-34 (the deletion of the account).
test.describe("the settings of the letters", () => {
  test("the letter about a new message can be switched off and on, and the choice stays", async ({ page }) => {
    test.skip(!(await messagingIsOn()), "there is no such letter while messaging is off in this backend")
    const person = newPerson("letters")
    await registerConfirmed(person)
    const api = await Api.login(person.email, person.password)
    await signIn(page, person, "/cabinet/account")

    const toggle = page.getByRole("switch", { name: "Письмо о новом сообщении" })
    await expect(toggle).toBeChecked()
    await toggle.click()
    await expect(toggle).not.toBeChecked()
    await expect.poll(async () => ((await (await api.get("/me/notification-settings")).json()) as { newMessage: boolean }).newMessage).toBe(false)

    await page.reload()
    await expect(toggle).not.toBeChecked()
    await toggle.click()
    await expect(toggle).toBeChecked()
    await expect.poll(async () => ((await (await api.get("/me/notification-settings")).json()) as { newMessage: boolean }).newMessage).toBe(true)
    await api.dispose()
  })

  test("only a master has the daily list of new requests, and can switch it off (ADR 0064)", async ({ page, browser }) => {
    test.skip(!(await boardIsOn()), "the board is off in this backend")
    const buyer = newPerson("no-digest")
    await registerConfirmed(buyer)
    await signIn(page, buyer, "/cabinet/account")
    await expect(page.getByRole("switch", { name: "Письма о заказах и заявках" })).toBeChecked()
    await expect(page.getByRole("switch", { name: "Сводка новых заявок" })).toHaveCount(0)

    const creator = await prepareCreator("digest", { publish: true })
    const cabinet = await (await browser.newContext()).newPage()
    await signIn(cabinet, creator.person, "/cabinet/account")
    const toggle = cabinet.getByRole("switch", { name: "Сводка новых заявок" })
    await expect(toggle).toBeChecked()
    await toggle.click()
    await expect(toggle).not.toBeChecked()
    await cabinet.reload()
    await expect(toggle).not.toBeChecked()
    await expect(cabinet.getByRole("switch", { name: "Письма о заказах и заявках" })).toBeChecked()
  })
})

// The name, the address and the password change in the settings (ADR 0040 of the backend).
test.describe("the data of the account", () => {
  test("the name changes at once", async ({ page }) => {
    const person = newPerson("renamed")
    await registerConfirmed(person)
    await signIn(page, person, "/cabinet/account")

    await page.getByRole("button", { name: "Изменить имя" }).click()
    await page.getByLabel("Новое имя").fill("  Анна Переименованная ")
    await page.getByRole("button", { name: "Сохранить имя" }).click()

    await expect(page.getByRole("main").getByText("Анна Переименованная", { exact: true })).toBeVisible()
    await expect(page.getByRole("banner").getByText("Анна Переименованная", { exact: true })).toBeVisible()
    await expect(page.getByLabel("Новое имя")).toBeHidden()
    await page.reload()
    await expect(page.getByRole("main").getByText("Анна Переименованная", { exact: true })).toBeVisible()
  })

  test("a new password needs the current one and ends the other sessions, this one stays", async ({ page }) => {
    const person = newPerson("repassword")
    await registerConfirmed(person)
    const elsewhere = await Api.login(person.email, person.password)
    await signIn(page, person, "/cabinet/account")

    await page.getByRole("button", { name: "Изменить пароль" }).click()
    await page.getByLabel("Текущий пароль").fill("not the password")
    await page.getByLabel("Новый пароль", { exact: true }).fill(NEW_PASSWORD)
    await page.getByLabel("Повторите новый пароль").fill(NEW_PASSWORD)
    await page.getByRole("button", { name: "Сохранить пароль" }).click()
    await expect(page.getByText("Текущий пароль введён неверно.")).toBeVisible()

    await page.getByLabel("Текущий пароль").fill(PASSWORD)
    await page.getByRole("button", { name: "Сохранить пароль" }).click()
    await expect(page.getByText(/Пароль изменён\. Входы на других устройствах завершены/)).toBeVisible()

    expect((await elsewhere.get("/me")).status()).toBe(401)
    await page.reload()
    await expect(page.getByRole("button", { name: "Изменить пароль" })).toBeVisible()
    await waitForMail(person.email, /Пароль вашего аккаунта EGG изменён/)
    const anonymous = await Api.anonymous()
    expect((await anonymous.post("/auth/login", { email: person.email, password: NEW_PASSWORD })).status()).toBe(200)
    await anonymous.dispose()
    await elsewhere.dispose()
  })

  test("a new address takes effect with the code mailed to it, until then the old one stays", async ({ page }) => {
    const person = newPerson("readdress")
    const moved = newPerson("moved")
    await registerConfirmed(person)
    await signIn(page, person, "/cabinet/account")

    await page.getByRole("button", { name: "Изменить почту" }).click()
    await page.getByLabel("Новый адрес").fill(moved.email)
    await page.getByLabel("Текущий пароль").fill(PASSWORD)
    await page.getByRole("button", { name: "Получить код" }).click()
    await expect(page.getByText(/ждёт подтверждения/)).toBeVisible()
    await expect(page.getByText(person.email)).toBeVisible()

    const mail = await waitForMail(moved.email, /Код для смены адреса почты/)
    const code = /[0-9]{6}/.exec(mail.subject)?.[0] ?? ""
    await page.getByLabel("Код из письма").fill(code)
    await page.getByRole("button", { name: "Подтвердить адрес" }).click()

    await expect(page.getByText(/Адрес изменён\. Теперь входите с ним/)).toBeVisible()
    await expect(page.getByText(moved.email)).toBeVisible()
    await expect(page.getByText(/ждёт подтверждения/)).toBeHidden()
    await waitForMail(person.email, /Адрес почты вашего аккаунта EGG изменён/)
    const anonymous = await Api.anonymous()
    expect((await anonymous.post("/auth/login", { email: moved.email, password: PASSWORD })).status()).toBe(200)
    expect((await anonymous.post("/auth/login", { email: person.email, password: PASSWORD })).status()).toBe(401)
    await anonymous.dispose()
  })

  test("a change of the address can be cancelled", async ({ page }) => {
    const person = newPerson("staying")
    await registerConfirmed(person)
    await signIn(page, person, "/cabinet/account")

    await page.getByRole("button", { name: "Изменить почту" }).click()
    await page.getByLabel("Новый адрес").fill(newPerson("never").email)
    await page.getByLabel("Текущий пароль").fill(PASSWORD)
    await page.getByRole("button", { name: "Получить код" }).click()
    await page.getByRole("button", { name: "Отменить смену адреса" }).click()

    await expect(page.getByText(/ждёт подтверждения/)).toBeHidden()
    await expect(page.getByRole("button", { name: "Изменить почту" })).toBeVisible()
    await expect(page.getByText(person.email)).toBeVisible()
  })
})

test.describe("deleting the account", () => {
  test("the question comes first, a refusal changes nothing, a yes ends the account and shows the farewell page (AC-34)", async ({ page }) => {
    const person = newPerson("leaving")
    await registerConfirmed(person)
    await signIn(page, person, "/cabinet/account")
    await expect(page.getByRole("navigation", { name: "Разделы кабинета" }).getByRole("link", { name: "Настройки" })).toHaveAttribute("aria-current", "page")
    await expect(page.getByText(person.email)).toBeVisible()

    const open = page.getByRole("button", { name: "Удалить аккаунт" })
    const dialog = page.getByRole("dialog", { name: "Удалить аккаунт?" })
    const confirm = dialog.getByRole("button", { name: "Удалить навсегда" })

    await open.click()
    await expect(confirm).toBeDisabled()
    // A person without a showcase is not told about one (ADR 0080).
    await expect(dialog.getByText("Ваши отзывы, подписки", { exact: false })).toBeVisible()
    await expect(dialog.getByText(/витрин/i)).toHaveCount(0)
    await dialog.getByRole("button", { name: "Не удалять" }).click()
    await expect(dialog).toBeHidden()
    await expect(page).toHaveURL(/\/cabinet\/account$/)

    await open.click()
    await expect(confirm).toBeDisabled()
    await dialog.getByRole("checkbox").check()
    await confirm.click()

    await expect(page).toHaveURL(/\/account-deleted$/)
    await expect(page.getByRole("heading", { name: "Аккаунт удалён", level: 1 })).toBeVisible()
    await expect(page.getByRole("banner").getByRole("link", { name: "Войти" })).toBeVisible()

    const anonymous = await Api.anonymous()
    expect((await anonymous.post("/auth/login", { email: person.email, password: PASSWORD })).status()).toBe(401)
    await anonymous.dispose()
  })

  test("the page is in the menu of the account, and the showcase of a creator who left is no longer public (AC-34)", async ({ page }) => {
    const creator = await prepareCreator("gone", { publish: true })
    await signIn(page, creator.person, "/")
    await page.getByRole("button", { name: "Меню аккаунта" }).click()
    await page.getByRole("menuitem", { name: "Настройки" }).click()
    await expect(page).toHaveURL(/\/cabinet\/account$/)

    await page.getByRole("button", { name: "Удалить аккаунт" }).click()
    await expect(page.getByRole("dialog").getByText("Витрина будет снята с публикации.")).toBeVisible()
    await expect(page.getByRole("dialog").getByText(/тексты витрины, её позиции, работы и посты сотрутся/)).toBeVisible()
    await page.getByRole("dialog").getByRole("checkbox").check()
    await page.getByRole("dialog").getByRole("button", { name: "Удалить навсегда" }).click()
    await expect(page).toHaveURL(/\/account-deleted$/)

    const anonymous = await Api.anonymous()
    await expect.poll(async () => (await anonymous.get(`/creators/${creator.creatorId}`)).status(), { timeout: 20_000 }).toBe(404)
    await anonymous.dispose()
  })
})
