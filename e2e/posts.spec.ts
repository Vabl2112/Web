import { expect, test } from "@playwright/test"
import { solidPng } from "./support/image"
import { ADMIN, adminApi, newPerson, prepareCreator, registerConfirmed, seenBy, signIn } from "./support/world"

// AC-54 and AC-55 in the part of the web client (ADR 0025).
test.describe("posts and subscriptions", () => {
  // The administrator signs in through the login page; on an empty database that account does not exist yet.
  test.beforeAll(async () => {
    await (await adminApi()).dispose()
  })

  test("a creator writes a post with a listing, the administrator approves it and it shows on the showcase (AC-54)", async ({ page, browser }) => {
    const creator = await prepareCreator("post", { publish: true })
    await signIn(page, creator.person, "/cabinet/posts")

    // It stands there from the first HTML on, switched off until the code of the page arrives (ADR 0067).
    await expect(page.locator('input[type="file"]')).toBeEnabled()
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

  test("a changed post stands first and marked on the card of the moderator until the text is approved (ADR 0050)", async ({ page }) => {
    const creator = await prepareCreator("edited", { publish: true })
    const write = async (text: string) =>
      creator.api.ok<{ id: string }>(creator.api.post("/me/posts", { text, photoMediaIds: [await creator.api.upload(solidPng("post", [47, 111, 143]))], listingIds: [] }), 201)
    const older = await write("Старый пост о глине")
    await write("Новый пост о глазури")
    const admin = await adminApi()
    await admin.ok(admin.post(`/admin/creators/${creator.creatorId}/content/approve`, await seenBy(admin, creator)), 204)
    await creator.api.ok(creator.api.put(`/me/posts/${older.id}`, { text: "Пишите мне в другом месте", listingIds: [] }), 200)

    await signIn(page, ADMIN, `/admin/moderation/${creator.creatorId}?state=CHANGED`)
    const posts = page.getByRole("region", { name: "Посты" })
    const first = posts.getByText(/Пишите мне в другом месте|Новый пост о глазури/).first()
    await expect(first).toHaveText("Пишите мне в другом месте")
    await expect(posts.getByText("Изменён после проверки")).toHaveCount(1)
    await page.getByRole("button", { name: "Текст в порядке" }).click()
    await expect(page.getByText(`Текст витрины «${creator.displayName}» проверен.`)).toBeVisible()

    await page.goto(`/admin/moderation/${creator.creatorId}`)
    await expect(posts.getByText("Новый пост о глазури")).toBeVisible()
    await expect(posts.getByText("Изменён после проверки")).toHaveCount(0)
    await admin.dispose()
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
