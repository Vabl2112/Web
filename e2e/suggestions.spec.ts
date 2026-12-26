import { randomUUID } from "node:crypto"
import { expect, test } from "@playwright/test"
import { solidPng } from "./support/image"
import { Api, adminApi, messagingIsOn, newPerson, prepareCreator, publishCreator, registerConfirmed, signIn } from "./support/world"

interface Item {
  id: string
  title: string
}

// Suggestions without machine learning (ADR 0032), in the part of the web client.
test.describe("suggestions", () => {
  test.beforeAll(async () => {
    await (await adminApi()).dispose()
  })

  test("a listing shows more of its maker and similar listings of others, a showcase shows similar masters (AC-61)", async ({ page }) => {
    // Similar are the best rated of the category first, so it is one where the other tests leave no reviews.
    const category = 3
    const maker = await prepareCreator("similar", { category })
    const categories = await maker.api.ok<{ items: { id: string }[] }>(maker.api.get("/categories"))
    const secondTitle = `Тарелка ${maker.person.name}`
    const second = await maker.api.ok<Item>(
      maker.api.post("/me/listings", {
        type: "READY_PRODUCT",
        title: secondTitle,
        description: "Гончарная тарелка.",
        categoryId: categories.items[category]!.id,
        priceFromMinor: 180000,
        deliveryAvailable: false,
        inStock: true,
      }),
      201,
    )
    await maker.api.ok(maker.api.post(`/me/listings/${second.id}/photos`, { mediaId: await maker.api.upload(solidPng("plate", [111, 47, 143])) }), 201)
    await publishCreator(maker)
    // Of the same category, and the newest showcase without a rating: among the first of the similar ones.
    const other = await prepareCreator("similar", { publish: true, category })
    const listings = await maker.api.ok<{ items: Item[] }>(maker.api.get(`/creators/${maker.creatorId}/listings`))
    const first = listings.items.find((listing) => listing.title === maker.listingTitle)
    expect(first).toBeDefined()

    await page.goto(`/listings/${first!.id}`)

    const more = page.getByRole("region", { name: "Ещё у мастера" })
    await expect(more.getByText(secondTitle)).toBeVisible()
    await expect(more.getByText(maker.listingTitle)).toHaveCount(0)
    const similar = page.getByRole("region", { name: "Похожие", exact: true })
    await expect(similar.getByText(other.listingTitle)).toBeVisible()
    await expect(similar.getByText(secondTitle)).toHaveCount(0)

    await page.goto(`/creators/${maker.creatorId}`)

    const masters = page.getByRole("region", { name: "Похожие мастера" })
    await expect(masters.getByText(other.displayName)).toBeVisible()
    await expect(masters.getByText(maker.displayName)).toHaveCount(0)
    await maker.api.dispose()
    await other.api.dispose()
  })

  test("[AC-70] a showcase shows the masters that five of its people also contacted, and the similar masters do not repeat them", async ({ page }) => {
    test.skip(!(await messagingIsOn()), "the pairs are made of answered conversations, and messaging is off in this backend")
    test.slow()
    const maker = await prepareCreator("alsocontacted", { publish: true })
    const other = await prepareCreator("alsocontacted", { publish: true })
    // Five people write to both masters and both answer: the least that makes a pair. A subscription alone would not count.
    for (let index = 0; index < 5; index += 1) {
      const person = newPerson("alsobuyer")
      await registerConfirmed(person)
      const api = await Api.login(person.email, person.password)
      for (const master of [maker, other]) {
        const conversation = await api.ok<{ id: string }>(
          api.post("/conversations", { creatorId: master.creatorId, text: "Здравствуйте! Делаете на заказ?", clientMessageId: randomUUID() }),
        )
        await master.api.ok(master.api.post(`/conversations/${conversation.id}/messages`, { text: "Добрый день, делаю.", clientMessageId: randomUUID() }))
      }
      await api.dispose()
    }
    // The backend of the E2E workflow counts the pairs every five seconds instead of once a day.
    const anonymous = await Api.anonymous()
    const related = async () =>
      (await anonymous.ok<{ items: { id: string }[] }>(anonymous.get(`/creators/${maker.creatorId}/also-contacted`))).items.map((item) => item.id)
    await expect.poll(related, { timeout: 30_000 }).toEqual([other.creatorId])
    await anonymous.dispose()

    await page.goto(`/creators/${maker.creatorId}`)

    const also = page.getByRole("region", { name: "С этим мастером также связывались" })
    await expect(also.getByText(other.displayName)).toBeVisible()
    await expect(page.getByRole("region", { name: "Похожие мастера" }).getByText(other.displayName)).toHaveCount(0)
    await maker.api.dispose()
    await other.api.dispose()
  })

  test("an empty search shows the closest listings and says which filters it dropped (AC-62)", async ({ page }) => {
    // The listing costs 2 500 ₽: nothing of it is up to 100 ₽, so the price is dropped.
    const maker = await prepareCreator("closest", { publish: true })

    await page.goto(`/listings?q=${encodeURIComponent(maker.person.name)}&priceMax=100`)

    const closest = page.getByRole("region", { name: "Близкие результаты" })
    await expect(closest.getByText("Точных совпадений нет, вот близкое: без учёта цены.")).toBeVisible()
    await expect(closest.getByText(maker.listingTitle)).toBeVisible()
    await maker.api.dispose()
  })

  test("a recommended post says why: by my interests, else by my city (AC-63)", async ({ page, browser }) => {
    const anonymous = await Api.anonymous()
    const cities = await anonymous.ok<{ items: { id: string }[] }>(anonymous.get(`/cities?q=${encodeURIComponent("Ка")}&limit=1`))
    await anonymous.dispose()
    const city = cities.items[0]!.id
    // A showcase to follow, of the category of every showcase of these tests: that category becomes the interest of the reader.
    const followed = await prepareCreator("interest", { publish: true })
    // A showcase in the city of the header, with a post.
    const author = await prepareCreator("interest")
    const categories = await author.api.ok<{ items: { id: string }[] }>(author.api.get("/categories"))
    await author.api.ok(
      author.api.put("/me/creator-profile", {
        displayName: author.displayName,
        bio: "Посуда на гончарном круге.",
        categoryId: categories.items[0]!.id,
        tags: ["кружки"],
        cityId: city,
      }),
    )
    const text = `Пост по интересам ${author.person.name}`
    const photoMediaIds = [await author.api.upload(solidPng("interest", [143, 143, 47]))]
    await author.api.ok(author.api.post("/me/posts", { photoMediaIds, text, listingIds: [] }), 201)
    await publishCreator(author)

    const reader = newPerson("interestreader")
    await registerConfirmed(reader)
    const readerApi = await Api.login(reader.email, reader.password)
    await readerApi.ok(readerApi.put(`/creators/${followed.creatorId}/subscription`))
    await readerApi.dispose()
    await signIn(page, reader, `/feed?cityId=${city}`)

    const recommended = page.getByRole("article", { name: `Пост ${author.displayName}` })
    await expect(recommended.getByText(text)).toBeVisible()
    await expect(recommended.getByText("По вашим интересам")).toBeVisible()

    // Somebody who follows nobody, has written to nobody and ordered nothing has no interests: the city is the reason.
    const stranger = newPerson("interestless")
    await registerConfirmed(stranger)
    const strangerPage = await (await browser.newContext()).newPage()
    await signIn(strangerPage, stranger, `/feed?cityId=${city}`)
    const same = strangerPage.getByRole("article", { name: `Пост ${author.displayName}` })
    await expect(same.getByText(text)).toBeVisible()
    await expect(same.getByText("В вашем городе")).toBeVisible()
    await followed.api.dispose()
    await author.api.dispose()
  })
})
