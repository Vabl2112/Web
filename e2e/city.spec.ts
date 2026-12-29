import { foundListing } from "./support/catalog"
import { expect, test } from "./support/test"
import { Api, prepareCreator, publishCreator, signIn } from "./support/world"

// AC-02 in the part of the web client: a city is chosen in the cabinet and the lists filter by it.
test("a creator chooses a city, and the catalog can be filtered by it (AC-02)", async ({ page, request }) => {
  const creator = await prepareCreator("city")
  // As a new showcase is: without a place (ADR 0065).
  const mine = await creator.api.ok<{ category: { id: string } }>(creator.api.get("/me/creator-profile"))
  await creator.api.ok(creator.api.put("/me/creator-profile", { displayName: creator.displayName, categoryId: mine.category.id }))
  await signIn(page, creator.person, "/cabinet/profile")
  await page.getByRole("radio", { name: "В своём городе" }).click()
  await page.getByLabel("Город", { exact: true }).fill("Казан")
  await page.getByRole("button", { name: /^Казань/ }).click()
  await expect(page.getByText(/Казань, Татарстан/)).toBeVisible()
  await page.getByRole("button", { name: "Сохранить" }).click()
  await expect(page.getByText("Сохранено.")).toBeVisible()
  await publishCreator(creator)

  const anonymous = await Api.anonymous()
  const profile = await anonymous.ok<{ city?: { name: string } }>(anonymous.get(`/creators/${creator.creatorId}`))
  await anonymous.dispose()
  expect(profile.city?.name).toBe("Казань")

  // The filter is in the address, so a filtered page can be shared; without a city the page shows every showcase. On a page of the list the
  // city is chosen with the button of the header, as in the first prototype.
  await page.goto(`/creators?q=${encodeURIComponent(creator.person.name)}`)
  await page.getByRole("button", { name: "Выбрать город" }).click()
  await page.getByLabel("Город", { exact: true }).fill("Казан")
  await page.getByRole("button", { name: /^Казань/ }).click()
  await expect(page).toHaveURL(/cityId=[0-9a-f-]{36}/)
  await expect(page.getByRole("button", { name: "Выбрать город" })).toContainText("Казань")
  await expect(page.getByRole("link", { name: new RegExp(creator.displayName) })).toBeVisible()
  const html = await (await request.get(page.url())).text()
  expect(html, "the filtered list as the server sends it").toContain(creator.displayName)

  await page.getByRole("button", { name: "Выбрать город" }).click()
  await page.getByRole("button", { name: "Показать все города" }).click()
  await expect(page).not.toHaveURL(/cityId=/)
})

// The button of the city in the header (the first prototype has one): the choice is the address of the list of masters.
test("the city button of the header leads to the masters of that city (AC-02)", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByRole("button", { name: "Выбрать город" })).toContainText("Все города")
  await page.getByRole("button", { name: "Выбрать город" }).click()
  await page.getByLabel("Город", { exact: true }).fill("Казан")
  await page.getByRole("button", { name: /^Казань/ }).click()
  await expect(page).toHaveURL(/\/creators\?.*cityId=[0-9a-f-]{36}/)
  await expect(page.getByRole("button", { name: "Выбрать город" })).toContainText("Казань")

  await page.getByRole("button", { name: "Выбрать город" }).click()
  await page.getByRole("button", { name: "Показать все города" }).click()
  await expect(page).not.toHaveURL(/cityId=/)
})

// A master names the city once, in the showcase; the buyers who choose it find the listings, too (ADR 0077).
test("a listing that names no city is found in the city of its master, and the forms say so (AC-03)", async ({ page }) => {
  const creator = await prepareCreator("place")
  const { items: cities } = await creator.api.ok<{ items: { id: string; name: string }[] }>(creator.api.get(`/cities?q=${encodeURIComponent("Казань")}&limit=1`))
  const kazan = cities[0]!
  const mine = await creator.api.ok<{ category: { id: string } }>(creator.api.get("/me/creator-profile"))
  await creator.api.ok(creator.api.put("/me/creator-profile", { displayName: creator.displayName, categoryId: mine.category.id, cityId: kazan.id }))
  await signIn(page, creator.person, "/cabinet/portfolio")
  await expect(page.getByText("нужно не менее трёх работ", { exact: false })).toBeVisible()
  await publishCreator(creator)

  await page.goto(`/listings?q=${encodeURIComponent(creator.listingTitle)}&cityId=${kazan.id}&cityName=${encodeURIComponent(kazan.name)}`)
  const card = foundListing(page, creator.listingTitle)
  await expect(card).toHaveCount(1)
  await expect(card).toContainText("Казань")
  await card.getByRole("link", { name: creator.listingTitle }).click()
  await expect(page).toHaveURL(/\/listings\/[0-9a-f-]{36}$/)
  await expect(page.getByRole("main").getByText("Казань").first()).toBeVisible()

  await page.goto("/cabinet/listings")
  await page.getByRole("button", { name: "Изменить", exact: true }).click()
  await expect(page.getByRole("dialog").getByText("Пусто — как у витрины: Казань.")).toBeVisible()
  // The three works were asked for the review, and it is behind.
  await page.goto("/cabinet/portfolio")
  await expect(page.getByText("Новые работы видны посетителям после проверки.")).toBeVisible()
  await expect(page.getByText("нужно не менее трёх работ", { exact: false })).toHaveCount(0)
})
