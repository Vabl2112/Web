import type { Page } from "@playwright/test"

/**
 * Keeps the code of the pages back, as a slow connection does: the server has drawn the page and the person can already type. The answer lets
 * the code in.
 */
export async function holdCode(page: Page): Promise<() => void> {
  let arrive = () => {}
  const arrived = new Promise<void>((resolve) => (arrive = resolve))
  await page.route(/\/_next\/static\/.*\.js/, async (route) => {
    await arrived
    // The page may be gone by now.
    await route.continue().catch(() => {})
  })
  return arrive
}
