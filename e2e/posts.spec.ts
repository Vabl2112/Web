import { expect, test } from "@playwright/test"
import { solidPng } from "./support/image"
import { ADMIN, adminApi, newPerson, prepareCreator, registerConfirmed, signIn } from "./support/world"

// AC-54 and AC-55 in the part of the web client (ADR 0025).
test.describe("posts and subscriptions", () => {
  // The administrator signs in through the login page; on an empty database that account does not exist yet.
  test.beforeAll(async () => {
    await (await adminApi()).dispose()
  })

  test("a creator writes a post with a listing, the administrator approves it and it shows on the showcase (AC-54)", async ({ page, browser }) => {
    const creator = await prepareCreator("post", { publish: true })
    await signIn(page, creator.person, "/cabinet/posts")

    await page.locator('input[type="file"]').setInputFiles([solidPng("post1", [143, 47, 79]), solidPng("post2", [47, 111, 143])])
    await page.getByLabel("Текст").first().fill("Новая партия кружек к празднику")
    await page.getByLabel(creator.listingTitle).first().check()
    await page.getByRole("button", { name: "Опубликовать" }).click()
    const mine = page.getByRole("listitem").filter({ hasText: "Новая партия кружек к празднику" })
    await expect(mine.getByText("На проверке")).toBeVisible()
    await expect(mine.getByText(`Позиции: ${creator.listingTitle}`)).toBeVisible()

    // Until it is approved the showcase has no tab of posts.
    const visitor = await (await browser.newContext()).newPage()
    await visitor.goto(`/creators/${creator.creatorId}`)
    await expect(visitor.getByRole("tab", { name: "Посты" })).toHaveCount(0)

    const admin = await (await browser.newContext()).newPage()
    await signIn(admin, ADMIN, `/admin/moderation/${creator.creatorId}`)
    const posts = admin.getByRole("region", { name: "Посты" })
    await expect(posts.getByText("Новая партия кружек к празднику")).toBeVisible()
    await posts.getByRole("button", { name: "Одобрить" }).click()
    await expect(posts.getByText("Одобрено")).toBeVisible()

    await visitor.reload()
    await visitor.getByRole("tab", { name: "Посты" }).click()
    const post = visitor.getByRole("article", { name: `Пост ${creator.displayName}` })
    await expect(post.getByText("Новая партия кружек к празднику")).toBeVisible()
    await expect(post.getByRole("link", { name: new RegExp(creator.listingTitle) })).toHaveAttribute("href", /\/listings\//)
    await expect(post.getByRole("button", { name: "Следующее фото" })).toBeVisible()

    await page.reload()
    await expect(mine.getByText("Одобрено")).toBeVisible()
    await creator.api.dispose()
  })

  test("a signed-in person follows a showcase and leaves it; a guest is sent to the login page (AC-55)", async ({ page }) => {
    const creator = await prepareCreator("followed", { publish: true })
    await page.goto(`/creators/${creator.creatorId}`)
    await expect(page.getByRole("link", { name: "Подписаться" })).toHaveAttribute("href", /\/login\?returnTo=/)
    // No subscribers is no number (ADR 0038).
    await expect(page.getByText("0 подписчиков")).toHaveCount(0)

    const reader = newPerson("reader")
    await registerConfirmed(reader)
    await signIn(page, reader, `/creators/${creator.creatorId}`)
    await page.getByRole("button", { name: "Подписаться" }).click()
    await expect(page.getByRole("button", { name: "Вы подписаны" })).toBeVisible()
    await expect(page.getByText("1 подписчик", { exact: true })).toBeVisible()

    await page.reload()
    await expect(page.getByRole("button", { name: "Вы подписаны" })).toBeVisible()
    await page.getByRole("button", { name: "Вы подписаны" }).click()
    await expect(page.getByRole("button", { name: "Подписаться" })).toBeVisible()
    await expect(page.getByText("1 подписчик", { exact: true })).toHaveCount(0)
    await expect(page.getByText("0 подписчиков")).toHaveCount(0)

    // The creator sees the number on the own showcase, without a button.
    const own = await creator.api.ok<{ subscribed: boolean }>(creator.api.get(`/creators/${creator.creatorId}/subscription`))
    expect(own.subscribed).toBe(false)
    await creator.api.dispose()
  })
})
