import type { Locator, Page } from "@playwright/test"

/**
 * The card of a listing among the ones the filters found. When they find nothing the page offers the closest listings with some filters
 * dropped (ADR 0032), and a listing the filters leave out may stand there: those cards are not counted as found.
 */
export function foundListing(page: Page, title: string): Locator {
  return page.locator("xpath=//article[not(ancestor::*[@aria-label='Близкие результаты'])]").filter({ hasText: title })
}
