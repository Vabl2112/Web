import { randomUUID } from "node:crypto"
import { expect, test } from "@playwright/test"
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

  test("a signed-in person is not asked for an address", async ({ page }) => {
    const person = newPerson("beta")
    await registerConfirmed(person)
    await signIn(page, person)
    await page.getByRole("button", { name: "Отзыв о бете" }).click()
    const dialog = page.getByRole("dialog", { name: "Отзыв о бете" })
    await expect(dialog.getByLabel("Сообщение")).toBeVisible()
    await expect(dialog.getByLabel("Почта для ответа (необязательно)")).toHaveCount(0)
  })
})
