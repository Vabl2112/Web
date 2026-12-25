import { expect, test } from "@playwright/test"
import { Api, newPerson, prepareCreator, publishCreator, registerConfirmed, signIn } from "./support/world"

const cityButton = "Выбрать город"

test("the search of the front page finds a thing, not only a master (ADR 0061)", async ({ page }) => {
  const creator = await prepareCreator("search-thing")
  // A word that only the listing has, like no other one, as the search forgives typos: the masters alone answered «ничего не нашлось»
  // while the thing was on sale.
  const word = Array.from({ length: 12 }, () => "бвгджзклмнпрстфхцчшщ"[Math.floor(Math.random() * 20)]).join("")
  const listings = await creator.api.ok<{ items: { id: string; category: { id: string } }[] }>(creator.api.get("/me/listings"))
  const { id, category } = listings.items[0]!
  const body = { type: "READY_PRODUCT", title: `Чайник ${word}`, description: "Глина.", categoryId: category.id, priceFromMinor: 250000, deliveryAvailable: false, inStock: true }
  await creator.api.ok(creator.api.put(`/me/listings/${id}`, body))
  await publishCreator(creator)

  await page.goto("/")
  const search = page.getByRole("main").getByRole("searchbox", { name: "Мастер, услуга или вещь" })
  await search.fill(word)
  await search.press("Enter")
  await expect(page).toHaveURL(/\/search\?q=/)
  await expect(page.getByRole("region", { name: "Услуги и товары" }).getByRole("link", { name: new RegExp(word) }).first()).toBeVisible()

  // The list of the masters says that nobody is called so, and shows the thing too.
  await page.goto(`/creators?q=${encodeURIComponent(word)}`)
  await expect(page.getByText(`По запросу «${word}» мастеров не нашлось.`)).toBeVisible()
  await expect(page.getByRole("region", { name: "Нашлось в услугах и товарах" })).toContainText(word)

  // The button of the header opens the same search with the field ready to type in.
  await page.getByRole("banner").getByRole("link", { name: "Поиск" }).click()
  await expect(page).toHaveURL(/\/search$/)
  const field = page.getByRole("searchbox", { name: "Мастер, услуга или вещь" })
  await expect(field).toBeFocused()
  await field.fill(creator.displayName)
  await expect(page.getByRole("region", { name: "Мастера" })).toContainText(creator.displayName)
})

test("the chosen city goes along from one section to another, and «Все города» forgets it (ADR 0061)", async ({ page }) => {
  await page.goto("/gallery")
  await page.getByRole("button", { name: cityButton }).click()
  await page.getByLabel("Город", { exact: true }).fill("Казан")
  await page.getByRole("button", { name: /^Казань/ }).click()
  await expect(page).toHaveURL(/\/creators\?.*cityId=/)

  const header = page.getByRole("banner")
  await header.getByRole("link", { name: "Услуги и товары" }).click()
  await expect(page).toHaveURL(/\/listings\?.*cityId=/)
  // A page without lists has no city in its address, the button shows it all the same, and the way on keeps it.
  await header.getByRole("link", { name: "Фотогалерея" }).click()
  await expect(page).toHaveURL(/\/gallery$/)
  await expect(page.getByRole("button", { name: cityButton })).toContainText("Казань")
  await page.reload()
  await expect(page.getByRole("button", { name: cityButton })).toContainText("Казань")
  await header.getByRole("link", { name: "Мастера", exact: true }).click()
  await expect(page).toHaveURL(/\/creators\?.*cityId=/)

  await page.getByRole("button", { name: cityButton }).click()
  await page.getByRole("button", { name: "Показать все города" }).click()
  await expect(page).not.toHaveURL(/cityId=/)
  await header.getByRole("link", { name: "Услуги и товары" }).click()
  await expect(page).toHaveURL(/\/listings$/)
  await expect(page.getByRole("button", { name: cityButton })).toContainText("Все города")
})

test("a city where nobody works says so and shows the masters of the others; a category without masters promises no answers (ADR 0061)", async ({ page }) => {
  await prepareCreator("search-elsewhere", { publish: true })
  const anonymous = await Api.anonymous()
  const cities = await anonymous.ok<{ items: { id: string; name: string }[] }>(anonymous.get(`/cities?q=${encodeURIComponent("Анадырь")}&limit=1`))
  const categories = await anonymous.ok<{ items: { id: string; slug: string }[] }>(anonymous.get("/categories"))
  const inhabited = await Promise.all(
    categories.items.map(async ({ id }) => (await anonymous.ok<{ items: unknown[] }>(anonymous.get(`/creators?limit=1&categoryId=${id}`))).items.length > 0),
  )
  await anonymous.dispose()
  const city = cities.items[0]!

  await page.goto(`/creators?cityId=${city.id}&cityName=${encodeURIComponent(city.name)}`)
  await expect(page.getByText(`В городе ${city.name} пока нет мастеров.`)).toBeVisible()
  await expect(page.getByRole("region", { name: "В других городах" }).getByRole("article").first()).toBeVisible()
  await page.getByRole("link", { name: "Показать все города" }).click()
  await expect(page).toHaveURL(/\/creators$/)

  const empty = categories.items.find((_, at) => !inhabited[at])
  test.skip(empty === undefined, "somebody works in every category of this backend")
  await page.goto(`/creators/category/${empty!.slug}`)
  await expect(page.getByText("В этой категории пока нет мастеров.")).toBeVisible()
  await expect(page.getByRole("link", { name: "Стать здесь первым мастером" })).toHaveAttribute("href", "/cabinet")
  await expect(page.getByRole("complementary", { name: "Биржа" })).toHaveCount(0)
})

test("a feed without posts offers masters to follow and things to look at (ADR 0061)", async ({ page }) => {
  await prepareCreator("search-feed", { publish: true })
  const buyer = newPerson("search-buyer")
  await registerConfirmed(buyer)
  await page.route("**/v1/feed?*", (route) => route.fulfill({ json: { items: [] } }))
  await signIn(page, buyer, "/")
  await expect(page.getByText("Постов пока нет.")).toBeVisible()
  const masters = page.getByRole("region", { name: "Мастера для подписки" })
  await masters.getByRole("button", { name: "Подписаться" }).first().click()
  await expect(masters.getByRole("button", { name: "Вы подписаны" })).toBeVisible()
  await expect(page.getByRole("region", { name: "Услуги и товары" }).getByRole("link").nth(1)).toBeVisible()
})
