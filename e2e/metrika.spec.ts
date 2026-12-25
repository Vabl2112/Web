import { expect, test, type Browser, type Page } from "@playwright/test"
import { METRIKA_CHOICE_KEY, METRIKA_OPTIONS, METRIKA_SCRIPT } from "../lib/metrika"
import { BASE_URL } from "./support/world"

/** The counter the web client was started with (`EGG_METRIKA_ID`); the workflow E2E of the backend starts it with this one. */
const METRIKA_ID = Number(process.env.E2E_METRIKA_ID ?? "12345678")

/** Every address of Yandex Metrika: they answer with an empty script here, so nothing reaches Yandex. */
const METRIKA = /^https:\/\/(mc\.yandex\.[a-z.]+|yastatic\.net)\//

const ORIGIN = new URL(BASE_URL).origin

/** A visitor who has not refused (the other specs start as one who has), and the addresses of Metrika the browser asked for. */
async function visitor(browser: Browser) {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } })
  const asked: string[] = []
  await context.route(METRIKA, async (route) => {
    asked.push(route.request().url())
    await route.fulfill({ contentType: "text/javascript", body: "" })
  })
  return { context, page: await context.newPage(), asked }
}

/** The calls of the counter that wait for its loader, as the page made them. */
const calls = (page: Page) => page.evaluate(() => (window as unknown as { ym?: { a?: unknown[][] } }).ym?.a ?? null)

const hits = async (page: Page) => ((await calls(page)) ?? []).filter((call) => call[1] === "hit")

const keptIn = (page: Page) => page.evaluate((key) => JSON.parse(window.localStorage.getItem(key) ?? "null")?.choice ?? null, METRIKA_CHOICE_KEY)

// Yandex Metrika by the terms of the site, with a refusal on /privacy (ADR 0033, ADR 0060).
test.describe("Yandex Metrika", () => {
  test("[AC-69] no page asks, each is sent without its query, the pages with a token are not, and /privacy refuses", async ({ browser }) => {
    const { context, page, asked } = await visitor(browser)
    await page.goto("/listings?q=секретный+запрос")
    await expect.poll(() => asked.filter((url) => url === METRIKA_SCRIPT).length).toBe(1)
    await expect(page.getByRole("region", { name: "Яндекс Метрика" })).toHaveCount(0)
    expect((await calls(page))?.[0]).toEqual([METRIKA_ID, "init", METRIKA_OPTIONS])
    await expect.poll(async () => (await hits(page)).map((hit) => hit[2])).toEqual([`${ORIGIN}/listings`])

    // A page opened from the menu, without loading the site again: its title and the page before it go with it.
    await page.getByRole("banner").getByRole("link", { name: "Мастера", exact: true }).click()
    await expect(page).toHaveURL(/\/creators$/)
    await expect.poll(async () => (await hits(page)).map((hit) => hit[2])).toEqual([`${ORIGIN}/listings`, `${ORIGIN}/creators`])
    const [, creators] = await hits(page)
    expect(creators![3]).toEqual({ title: await page.title(), referer: `${ORIGIN}/listings` })
    expect(JSON.stringify(await calls(page))).not.toContain("секретный")

    // A page whose address carries a token from a letter does not load the counter.
    await page.goto("/reset-password?token=e2e-secret-token")
    await page.waitForLoadState("networkidle")
    expect(await calls(page)).toBeNull()
    expect(asked.filter((url) => url === METRIKA_SCRIPT)).toHaveLength(1)

    // The terms lead to /privacy; the refusal there deletes what the counter left on the site and loads the page without it.
    await page.goto("/terms")
    await page.getByRole("link", { name: "политике обработки персональных данных" }).click()
    await expect(page).toHaveURL(/\/privacy#metrika$/)
    await page.goto("/privacy")
    await expect(page.getByText("В этом браузере Метрика включена.")).toBeVisible()
    await expect.poll(async () => (await hits(page)).map((hit) => hit[2])).toEqual([`${ORIGIN}/privacy`])
    await page.evaluate(() => {
      document.cookie = "_ym_uid=1765000000123456789; path=/"
      window.localStorage.setItem("_ym12345678_lastHit", "1")
    })
    await Promise.all([page.waitForEvent("load"), page.getByRole("button", { name: "Отключить Метрику" }).click()])
    await expect(page.getByText("В этом браузере Метрика отключена.")).toBeVisible()
    expect(await keptIn(page)).toBe("denied")
    expect(await calls(page)).toBeNull()
    expect((await context.cookies()).filter((cookie) => cookie.name.startsWith("_ym"))).toEqual([])
    expect(await page.evaluate(() => window.localStorage.getItem("_ym12345678_lastHit"))).toBeNull()

    // The refusal holds on the next pages, until it is taken back.
    const loads = asked.length
    await page.goto("/creators")
    await page.waitForLoadState("networkidle")
    expect(await calls(page)).toBeNull()
    expect(asked).toHaveLength(loads)
    await page.goto("/privacy")
    await page.getByRole("button", { name: "Включить Метрику" }).click()
    await expect(page.getByText("В этом браузере Метрика включена.")).toBeVisible()
    await expect.poll(async () => (await hits(page)).map((hit) => hit[2])).toEqual([`${ORIGIN}/privacy`])
    expect(await keptIn(page)).toBeNull()
    await context.close()
  })

  test("[AC-69] a refusal in another tab stops the counter: its next page is loaded without it, and what it left is deleted", async ({
    browser,
  }) => {
    const { context, page, asked } = await visitor(browser)
    await page.goto("/listings")
    await expect.poll(async () => (await hits(page)).map((hit) => hit[2])).toEqual([`${ORIGIN}/listings`])

    const other = await context.newPage()
    await other.goto("/privacy")
    await expect(other.getByText("В этом браузере Метрика включена.")).toBeVisible()
    const heard = page.evaluate(() => new Promise<void>((resolve) => window.addEventListener("storage", () => resolve(), { once: true })))
    await Promise.all([other.waitForEvent("load"), other.getByRole("button", { name: "Отключить Метрику" }).click()])
    await heard
    const loads = asked.length

    // The counter of the first tab still runs and may write again; its next page is a new load, which deletes what it wrote.
    await page.evaluate(() => {
      document.cookie = "_ym_d=1765000000; path=/"
    })
    await Promise.all([page.waitForEvent("load"), page.getByRole("banner").getByRole("link", { name: "Мастера", exact: true }).click()])
    await expect(page).toHaveURL(/\/creators$/)
    expect(await calls(page)).toBeNull()
    await expect.poll(async () => (await context.cookies()).filter((cookie) => cookie.name.startsWith("_ym"))).toEqual([])
    expect(asked).toHaveLength(loads)
    await context.close()
  })
})
