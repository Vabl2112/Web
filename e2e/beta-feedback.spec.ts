import { randomUUID } from "node:crypto"
import { expect, test } from "./support/test"
import { waitForMail } from "./support/mail"
import { ADMIN, newPerson, registerConfirmed, signIn, siteFeedbackIsOn } from "./support/world"

// The button of feedback about the beta (ADR 0026): the text goes by e-mail to the team (by default the bootstrap administrator).
test.describe("the feedback about the beta", () => {
  test.beforeEach(async () => {
    test.skip(!(await siteFeedbackIsOn()), "the feedback about the beta is off in this backend")
  })

  test("a guest sends it with an address for an answer, and the team gets the mail", async ({ page }) => {
    const id = randomUUID()
    const marker = `Калькулятор молчит ${id}`
    await page.goto("/creators")
    await page.getByRole("button", { name: "Отзыв о бете" }).click()
    const dialog = page.getByRole("dialog", { name: "Отзыв о бете" })
    await dialog.getByRole("button", { name: "Отправить" }).click()
    await expect(dialog.getByText("Напишите, что случилось или что улучшить.")).toBeVisible()

    await dialog.getByLabel("Сообщение").fill(marker)
    await dialog.getByLabel("Почта для ответа (необязательно)").fill("tester@example.org")
    await dialog.getByRole("button", { name: "Отправить" }).click()
    await expect(dialog.getByText("Спасибо! Мы прочитаем каждое сообщение.")).toBeVisible()

    // Mails of earlier runs carry the same subject: the one of this run is the one with its id.
    const seen = new Set<string>()
    let mail = await waitForMail(ADMIN.email, /Отзыв о бете EGG/)
    while (!mail.text.includes(id)) {
      seen.add(mail.id)
      mail = await waitForMail(ADMIN.email, /Отзыв о бете EGG/, seen)
    }
    // Only the ASCII parts are compared: e2e/dev/mailpit-lite.mjs does not decode the Cyrillic of a body the way Mailpit does.
    expect(mail.text).toContain(": /creators")
    expect(mail.text).toContain("tester@example.org")
  })

  test("the link of a mail opens a letter to the team, and a guest has to say where to answer (ADR 0064)", async ({ page }) => {
    await page.goto("/#support")
    const dialog = page.getByRole("dialog", { name: "Написать команде" })
    await dialog.getByLabel("Сообщение").fill("За что скрыта моя витрина?")
    await dialog.getByRole("button", { name: "Отправить" }).click()
    await expect(dialog.getByText("Укажите почту, на которую ответить.")).toBeVisible()
    await dialog.getByLabel("Почта для ответа").fill("tester@example.org")
    await dialog.getByRole("button", { name: "Отправить" }).click()
    await expect(dialog.getByText("Спасибо! Мы прочитаем каждое сообщение.")).toBeVisible()
    await page.reload()
    await expect(page.getByRole("button", { name: "Отзыв о бете" }).filter({ visible: true }).first()).toBeVisible()
    await expect(dialog).toHaveCount(0)
  })

  test("on a phone it stands in the menu and in the footer, not over the page", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto("/creators")
    const lines = page.getByRole("button", { name: "Отзыв о бете" }).filter({ visible: true })
    await expect(lines).toHaveCount(1)
    await page.getByRole("contentinfo").getByRole("button", { name: "Отзыв о бете" }).click()
    const dialog = page.getByRole("dialog", { name: "Отзыв о бете" })
    await expect(dialog.getByLabel("Сообщение")).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden()

    await page.getByRole("banner").getByRole("button", { name: /меню/i }).click()
    await page.getByRole("dialog").getByRole("button", { name: "Отзыв о бете" }).click()
    await expect(dialog.getByLabel("Сообщение")).toBeVisible()
  })

  test("a signed-in person is not asked for an address", async ({ page }) => {
    const person = newPerson("beta")
    await registerConfirmed(person)
    // Not the front page: it takes a signed-in person on to the feed, and a click made meanwhile is lost.
    await signIn(page, person, "/cabinet/account")
    await page.getByRole("button", { name: "Отзыв о бете" }).click()
    const dialog = page.getByRole("dialog", { name: "Отзыв о бете" })
    await expect(dialog.getByLabel("Сообщение")).toBeVisible()
    await expect(dialog.getByLabel("Почта для ответа (необязательно)")).toHaveCount(0)
  })
})
