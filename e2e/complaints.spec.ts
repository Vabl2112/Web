import { expect, test } from "@playwright/test"
import { ADMIN, adminApi, newPerson, prepareCreator, registerConfirmed, signIn } from "./support/world"

// ADR 0028 in the part of the web client: a person complains about a showcase, an administrator closes the complaint.
test("a person complains about a showcase once, the creator cannot complain about their own, and an administrator closes it (ADR 0028)", async ({
  page,
  browser,
}) => {
  await (await adminApi()).dispose()
  const creator = await prepareCreator("accused", { publish: true })
  const buyer = newPerson("reporter")
  await registerConfirmed(buyer)

  // A guest is sent to the login page.
  const guest = await browser.newPage()
  await guest.goto(`/creators/${creator.creatorId}`)
  await expect(guest.getByRole("link", { name: "Пожаловаться" })).toHaveAttribute("href", /\/login\?returnTo=/)

  // The buyer picks a reason and sends; a second complaint while the first waits is refused in words.
  await signIn(page, buyer, `/creators/${creator.creatorId}`)
  await page.getByRole("button", { name: "Пожаловаться" }).click()
  await page.getByRole("button", { name: "Отправить жалобу" }).click()
  await expect(page.getByText("Выберите причину.")).toBeVisible()
  await page.getByRole("radio", { name: "Мошенничество" }).click()
  await page.getByLabel("Подробности (необязательно)").fill("Takes prepayment and disappears.")
  await page.getByRole("button", { name: "Отправить жалобу" }).click()
  await expect(page.getByText("Спасибо, жалоба отправлена.", { exact: false })).toBeVisible()
  await page.getByRole("button", { name: "Закрыть" }).first().click()
  await page.getByRole("button", { name: "Пожаловаться" }).click()
  await page.getByRole("radio", { name: "Спам или реклама" }).click()
  await page.getByRole("button", { name: "Отправить жалобу" }).click()
  await expect(page.getByText("Вы уже пожаловались на это, жалоба ждёт решения.")).toBeVisible()

  // The creator cannot complain about their own showcase.
  const own = await browser.newPage()
  await signIn(own, creator.person, `/creators/${creator.creatorId}`)
  await own.getByRole("button", { name: "Пожаловаться" }).click()
  await own.getByRole("radio", { name: "Спам или реклама" }).click()
  await own.getByRole("button", { name: "Отправить жалобу" }).click()
  await expect(own.getByText("На свою витрину и её материалы жаловаться нельзя.")).toBeVisible()

  // The administrator sees it among the new ones, with the showcase and both people, and closes it with a note.
  const admin = await browser.newPage()
  await signIn(admin, ADMIN, "/admin/complaints")
  const item = admin.getByRole("listitem").filter({ hasText: buyer.email })
  await expect(item).toContainText(creator.displayName)
  await expect(item).toContainText("Мошенничество")
  await expect(item).toContainText("Takes prepayment and disappears.")
  await expect(item).toContainText(creator.person.email)
  await item.getByRole("button", { name: "Меры приняты" }).click()
  await admin.getByLabel("Заметка (необязательно)").fill("Showcase suspended.")
  await admin.getByRole("button", { name: "Закрыть жалобу" }).click()
  await expect(admin.getByRole("listitem").filter({ hasText: buyer.email })).toHaveCount(0)
  await admin.getByRole("link", { name: "Разобранные" }).click()
  const closed = admin.getByRole("listitem").filter({ hasText: buyer.email })
  await expect(closed).toContainText("Меры приняты")
  await expect(closed).toContainText("Showcase suspended.")
})
