import { expect, type Page, test } from "@playwright/test"
import { prepareCreator } from "./support/world"

// ADR 0055: what a visitor notices between a click and the next page, and what may run on a page.

/** The policy as the browser applies it: every script or address it has refused. */
async function refusals(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    const refused: string[] = []
    Object.assign(window, { __refused: refused })
    document.addEventListener("securitypolicyviolation", (event) => refused.push(`${event.effectiveDirective} ${event.blockedURI}`))
  })
  return () => page.evaluate(() => (window as unknown as { __refused: string[] }).__refused)
}

test("a line on top of the window answers a click while the next page is on its way", async ({ page }) => {
  const creator = await prepareCreator("line", { publish: true })
  await page.goto(`/creators?q=${encodeURIComponent(creator.displayName)}`)
  const line = page.locator("[data-navigation-progress]")
  await expect(line).toHaveCount(0)

  let go = () => {}
  const held = new Promise<void>((resolve) => (go = resolve))
  await page.route(`**/creators/${creator.creatorId}*`, async (route) => {
    await held
    await route.continue()
  })
  await page.locator(`a[href="/creators/${creator.creatorId}"]`).first().click()
  await expect(line).toBeVisible()
  expect(new URL(page.url()).pathname).toBe("/creators")

  go()
  await page.waitForURL(`**/creators/${creator.creatorId}`)
  await expect(page.getByRole("heading", { level: 1, name: creator.displayName })).toBeVisible()
  await expect(line).toHaveCount(0)
})

test("the pages run under a policy with a nonce of their own, and a script without it does not run", async ({ page, request }) => {
  const nonceOf = async (path: string) => /'nonce-([^']+)'/.exec((await request.get(path)).headers()["content-security-policy"] ?? "")?.[1]
  const first = await nonceOf("/")
  expect(first).toBeTruthy()
  expect(await nonceOf("/")).not.toBe(first)
  expect((await request.get("/creators")).headers()["content-security-policy"]).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/)

  const refused = await refusals(page)
  for (const path of ["/", "/creators", "/listings", "/gallery", "/login", "/register", "/privacy", "/no/such/page"]) {
    await page.goto(path)
    await expect(page.locator("h1").first(), path).toBeVisible()
    expect(await refused(), path).toEqual([])
  }

  // What a text of a person would be if it ever came into the page as HTML: an inline script and a handler in an attribute.
  const smuggled = `<script>window.__hacked = "script"</script><img src="/no-such.png" onerror="window.__hacked = 'handler'">`
  await page.route("**/privacy", async (route) => {
    const response = await route.fetch()
    const html = await response.text()
    expect(html).toContain("<main")
    await route.fulfill({ response, body: html.replace("<main", `${smuggled}<main`) })
  })
  await page.goto("/privacy")
  await expect.poll(async () => (await refused()).filter((line) => line.endsWith(" inline")).length).toBeGreaterThanOrEqual(2)
  expect(await page.evaluate(() => (window as unknown as { __hacked?: string }).__hacked)).toBeUndefined()
})

test("an error of our script on a page is told to the team once, without the parameters of the address", async ({ page }) => {
  const reports: Record<string, string>[] = []
  await page.route("**/api/v1/meta/client-errors", async (route) => {
    reports.push(route.request().postDataJSON() as Record<string, string>)
    await route.fulfill({ status: 204 })
  })
  await page.goto("/creators?q=anna%40example.org")
  await expect(page.locator("h1").first()).toBeVisible()
  await page.evaluate(() => {
    const thrown = (stack: string) => Object.assign(new TypeError("title is undefined"), { stack })
    const ours = thrown(`TypeError: title is undefined\n    at a (${window.location.origin}/_next/static/chunks/a.js:1:1)`)
    for (const error of [thrown("at b (chrome-extension://abc/b.js:1:1)"), ours, ours]) {
      window.dispatchEvent(new ErrorEvent("error", { error, message: error.message }))
    }
  })

  await expect.poll(() => reports.length).toBe(1)
  expect(reports[0]).toMatchObject({ kind: "SCRIPT", message: "TypeError: title is undefined", page: "/creators" })
  expect(JSON.stringify(reports[0])).not.toContain("anna")
})
