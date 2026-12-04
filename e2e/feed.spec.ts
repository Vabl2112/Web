import { expect, test } from "@playwright/test"
import { solidPng } from "./support/image"
import { adminApi, newPerson, prepareCreator, publishCreator, registerConfirmed, signIn } from "./support/world"

// AC-56 in the part of the web client (ADR 0025): the feed on the front page of a buyer and on /feed.
test.describe("the feed", () => {
  test.beforeAll(async () => {
    await (await adminApi()).dispose()
  })

  test("a buyer gets recommendations and masters, follows a master from a post and then sees the posts of the subscription first (AC-56)", async ({ page, browser }) => {
    // A post written before the first publication is approved together with the showcase.
    const creator = await prepareCreator("feed")
    const text = `Пост для ленты ${creator.person.name}`
    const photoMediaIds = [await creator.api.upload(solidPng("feed1", [143, 79, 47])), await creator.api.upload(solidPng("feed2", [47, 79, 143]))]
    await creator.api.ok(creator.api.post("/me/posts", { photoMediaIds, text, listingIds: [] }), 201)
    await publishCreator(creator)

    const buyer = newPerson("feedreader")
    await registerConfirmed(buyer)
    await signIn(page, buyer, "/")

    // Without subscriptions the masters to follow come first; on a computer they stand in the right column.
    await expect(page.getByRole("region", { name: "Мастера для подписки" })).toBeVisible()
    const recommended = page.getByRole("article", { name: `Пост ${creator.displayName}` })
    await expect(recommended.getByText(text)).toBeVisible()
    await expect(recommended.getByText("Рекомендация")).toBeVisible()
    await expect(page.getByRole("link", { name: "Лента" }).first()).toHaveAttribute("href", "/feed")

    await recommended.getByRole("button", { name: "Подписаться" }).click()
    await expect(recommended.getByRole("button", { name: "Вы подписаны" })).toBeVisible()

    // With a subscription its posts come first, without the mark, and the feed says where they end.
    await page.goto("/feed")
    const followed = page.getByRole("article", { name: `Пост ${creator.displayName}` })
    await expect(followed).toHaveCount(1)
    await expect(followed.getByText(text)).toBeVisible()
    await expect(followed.getByText("Рекомендация")).toHaveCount(0)
    await expect(page.getByText("Вы всё посмотрели")).toBeVisible()

    // A guest is sent to the login page and back.
    const guest = await (await browser.newContext()).newPage()
    await guest.goto("/feed")
    await expect(guest).toHaveURL(/\/login\?returnTo=%2Ffeed/)
    await creator.api.dispose()
  })
})
