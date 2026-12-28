import { test as base } from "@playwright/test"

export * from "@playwright/test"

/**
 * The runner of the specs. The pages a spec has opened for its people are closed after it: otherwise they stay until the browser goes, and in
 * the engine of Safari each takes a tenth of a processor core even at rest, so after ten of them every step waits for seconds.
 */
export const test = base.extend<{ closeAll: void }>({
  closeAll: [
    async ({ browser }, use) => {
      await use()
      await Promise.all(browser.contexts().map((context) => context.close()))
    },
    { auto: true },
  ],
})
