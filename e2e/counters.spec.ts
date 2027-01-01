import { type Page, type Response, expect, test } from "./support/test"
import { foundListing } from "./support/catalog"
import { solidPng } from "./support/image"
import { ADMIN, Api, adminApi, messagingIsOn, prepareCreator, publishCreator, signIn } from "./support/world"

interface Statistics {
  weeks: { views: number; writes: number }[]
  sources: { source: string; views: number }[]
}

/** The counters reach the tables every second in the E2E stack and every minute in a stack started by hand. */
const FLUSH_WAIT = 90_000

/** Waits for the report of a view (ADR 0032) that [match] picks out by its body. */
function viewReported(page: Page, match: (body: { subject: string; source: string; event: string }) => boolean): Promise<Response> {
  return page.waitForResponse((response) => {
    const request = response.request()
    return request.method() === "POST" && new URL(response.url()).pathname === "/api/v1/views" && match(request.postDataJSON())
  })
}

// The counters of ADR 0032, in the part of the web client: what a page reports and what a master and the administrator read.
test.describe("counters", () => {
  test.beforeAll(async () => {
    await (await adminApi()).dispose()
  })

  test("a master sees the views of the showcase, its listings and posts by source, and the presses of «Написать» (AC-64, AC-65, AC-68)", async ({ page }) => {
    test.setTimeout(FLUSH_WAIT + 60_000)
    const maker = await prepareCreator("counters")
    const photoMediaIds = [await maker.api.upload(solidPng("counted", [79, 47, 143]))]
    await maker.api.ok(maker.api.post("/me/posts", { photoMediaIds, text: `Пост ${maker.person.name}`, listingIds: [] }), 201)
    await publishCreator(maker)
    const writes = (await messagingIsOn()) ? 1 : 0

    // A guest finds the listing by a search, goes on to the showcase, reads its posts and presses «Написать».
    await page.goto(`/listings?q=${encodeURIComponent(maker.person.name)}`)
    const listing = viewReported(page, (body) => body.subject === "LISTING")
    await foundListing(page, maker.listingTitle).getByRole("link", { name: maker.listingTitle }).click()
    expect((await listing).request().postDataJSON()).toMatchObject({ source: "SEARCH", event: "VIEW" })
    expect((await listing).status()).toBe(204)
    const showcase = viewReported(page, (body) => body.subject === "CREATOR")
    await page.getByRole("link", { name: /Открыть витрину/ }).click()
    expect((await showcase).request().postDataJSON()).toMatchObject({ source: "SHOWCASE", event: "VIEW" })
    const post = viewReported(page, (body) => body.subject === "POST")
    await page.getByRole("tab", { name: "Посты" }).click()
    // Half of a post has to be on the screen.
    await page.getByRole("article", { name: `Пост ${maker.displayName}` }).evaluate((node) => node.scrollIntoView({ block: "center" }))
    expect((await post).request().postDataJSON()).toMatchObject({ source: "SHOWCASE", event: "VIEW" })
    if (writes > 0) {
      const write = viewReported(page, (body) => body.event === "WRITE")
      await page.getByRole("link", { name: "Написать" }).first().click()
      expect((await write).request().postDataJSON()).toMatchObject({ subject: "CREATOR", source: "SHOWCASE" })
    }

    // The master reads them once the counters reached the tables.
    await expect
      .poll(async () => (await maker.api.ok<Statistics>(maker.api.get("/me/statistics?weeks=1"))).weeks[0], { timeout: FLUSH_WAIT })
      .toEqual(expect.objectContaining({ views: 3, writes }))
    await signIn(page, maker.person, "/cabinet/statistics")
    await expect(page.getByRole("heading", { name: "Статистика" })).toBeVisible()
    const totals = page.getByRole("region", { name: "Итого за период" })
    await expect(totals).toContainText("Просмотры3")
    await expect(totals).toContainText(`Нажали «Написать»${writes}`)
    await expect(page.getByRole("row", { name: "Витрина 2" })).toBeVisible()
    await expect(page.getByRole("row", { name: "Поиск 1" })).toBeVisible()
    // The parts of the showcase, the subscribers and the answers (AC-68).
    await expect(page.getByRole("row", { name: `Позиция: ${maker.listingTitle} 1` })).toBeVisible()
    await expect(page.getByRole("row", { name: `Пост: Пост ${maker.person.name} 1` })).toBeVisible()
    await expect(totals).toContainText("Новые подписчики0")
    await expect(totals).toContainText("в прошлом периоде тоже 0")
    await expect(totals).toContainText("Ответы на диалоги")
    // The first page of the cabinet sums up four weeks: the same views and presses, and the side menu marks its overview.
    await page.getByRole("navigation", { name: "Разделы кабинета" }).getByRole("link", { name: "Обзор" }).click()
    const summary = page.getByRole("region", { name: "За четыре недели" })
    await expect(summary).toContainText("Просмотры3")
    await expect(summary).toContainText(`Нажали «Написать»${writes}`)
    await expect(summary).toContainText("Подписчики0")
    await expect(page.getByRole("navigation", { name: "Быстрые действия" }).getByRole("link", { name: "Добавить работу" })).toHaveAttribute(
      "href",
      "/cabinet/portfolio",
    )
    await maker.api.dispose()
  })

  test("the administrator sees what was searched and found nothing (AC-66)", async ({ page }) => {
    test.setTimeout(FLUSH_WAIT + 60_000)
    const query = `нетакого${Date.now().toString(36)}`

    await page.goto(`/listings?q=${encodeURIComponent(query.toUpperCase())}`)
    // The page asked the API for the list: the search is counted, whether the closest listings stand below or nothing.
    await expect(page.getByText(/^Найдено /)).toBeVisible()

    const admin = await adminApi()
    const reportOf = () => admin.ok<{ items: { query: string; searches: number; empty: number }[] }>(admin.get("/admin/search-report?emptyOnly=true&limit=200"))
    // The report has room for 200 queries, the most searched first: on a stand that has seen many runs one search does not get into it.
    const before = (await reportOf()).items
    if (before.length === 200) {
      const guest = await Api.anonymous()
      for (let times = 0; times <= before.at(-1)!.searches; times++) await guest.get(`/listings?q=${encodeURIComponent(query)}`)
      await guest.dispose()
    }
    await expect
      .poll(
        async () => {
          const report = await reportOf()
          return report.items.find((item) => item.query === query)?.empty ?? 0
        },
        { timeout: FLUSH_WAIT },
      )
      .toBeGreaterThan(0)
    await admin.dispose()
    await signIn(page, ADMIN, "/admin/search")
    await expect(page.getByRole("heading", { name: "Поиск" })).toBeVisible()
    await page.getByLabel("Только без результата").check()
    // A thing that is not found is looked for among the masters too, and that search stands in a row of its own: it is seen in the first
    // days of a month, while the report is short.
    await expect(page.getByRole("row", { name: `${query} Услуги и товары` })).toBeVisible()
  })
})
