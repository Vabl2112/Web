import { expect, test } from "@playwright/test"
import { prepareCreator } from "./support/world"

// The pages for search engines and for the previews of links: robots.txt, the sitemap and the Open Graph tags of a showcase.
test.describe("search engines", () => {
  test("robots.txt closes the private pages, the sitemap lists a published showcase, and the showcase has its preview", async ({ page, request }) => {
    const creator = await prepareCreator("seo", { publish: true })

    const robots = await (await request.get("/robots.txt")).text()
    expect(robots).toContain("Disallow: /cabinet")
    expect(robots).toMatch(/Sitemap: https?:\/\/\S+\/sitemap\.xml/)

    // The newest showcase comes first in the list the sitemap reads.
    const sitemap = await (await request.get("/sitemap.xml")).text()
    expect(sitemap).toContain(`/creators/${creator.creatorId}</loc>`)

    await page.goto(`/creators/${creator.creatorId}`)
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", creator.displayName)
    await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute("content", "EGG")
    await expect(page.getByRole("contentinfo")).toBeVisible()
    await creator.api.dispose()
  })
})
