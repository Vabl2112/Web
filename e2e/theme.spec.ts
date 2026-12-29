import { expect, type Page, test } from "./support/test"

const THEME = "Тема оформления"

/** How light the page is, as drawn: the class alone would also pass with styles that did not change. */
async function lightness(page: Page): Promise<number> {
  return page.evaluate(() => {
    const context = document.createElement("canvas").getContext("2d")!
    context.fillStyle = getComputedStyle(document.body).backgroundColor
    context.fillRect(0, 0, 1, 1)
    return context.getImageData(0, 0, 1, 1).data[0]!
  })
}

const expectDark = (page: Page) => expect.poll(() => lightness(page)).toBeLessThan(60)
const expectLight = (page: Page) => expect.poll(() => lightness(page)).toBeGreaterThan(200)

/** The bar of a phone above the page takes the first colour of the head that fits the device; it must be the one of the page itself. */
async function expectBarLikePage(page: Page) {
  const colours = () =>
    page.evaluate(() => {
      const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!
      const drawn = (colour: string) => {
        context.fillStyle = colour
        context.fillRect(0, 0, 1, 1)
        return [...context.getImageData(0, 0, 1, 1).data].join()
      }
      const bars = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')]
      const bar = bars.find((meta) => !meta.media || matchMedia(meta.media).matches)
      return { bar: bar ? drawn(bar.content) : null, page: drawn(getComputedStyle(document.body).backgroundColor) }
    })
  const same = async () => {
    const { bar, page: body } = await colours()
    return bar === body
  }
  await expect.poll(same).toBe(true)
}

// ADR 0049: until a person chooses, the site looks as the system does, from the first paint, and changes together with it.
test("the theme of the system is taken at once and followed (ADR 0049)", async ({ page }) => {
  const errors: string[] = []
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()))
  await page.emulateMedia({ colorScheme: "dark" })
  await page.goto("/", { waitUntil: "commit" })
  // The class is there as soon as the body is: the script runs before React, so a dark page never flashes white.
  await page.waitForFunction(() => document.body !== null && document.querySelector("header") !== null)
  expect(await page.evaluate(() => document.documentElement.classList.contains("dark"))).toBe(true)
  await expectDark(page)
  await expect(page.getByRole("button", { name: THEME })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.style.colorScheme), "the fields and the scroll bars of the browser").toBe("dark")

  await expectBarLikePage(page)
  await page.emulateMedia({ colorScheme: "light" })
  await expectLight(page)
  await expectBarLikePage(page)
  await page.emulateMedia({ colorScheme: "dark" })
  await expectDark(page)
  expect(errors.filter((text) => /hydrat/i.test(text))).toEqual([])
})

test("a chosen theme beats the system and is kept, and the system can be taken again (ADR 0049)", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" })
  await page.goto("/creators")
  await page.getByRole("button", { name: THEME }).click()
  await expect(page.getByRole("menuitemradio", { name: "Системная" })).toBeChecked()
  await page.getByRole("menuitemradio", { name: "Светлая" }).click()
  await expectLight(page)
  await expectBarLikePage(page)
  await page.goto("/login")
  await expectLight(page)
  await expectBarLikePage(page)

  await page.goto("/creators")
  await page.getByRole("button", { name: THEME }).click()
  await expect(page.getByRole("menuitemradio", { name: "Светлая" })).toBeChecked()
  await page.getByRole("menuitemradio", { name: "Системная" }).click()
  await expectDark(page)
})

test("on a phone the theme is chosen in the menu (ADR 0049)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: "light" })
  await page.goto("/")
  await expect(page.getByRole("button", { name: THEME })).toBeHidden()
  await page.getByRole("button", { name: "Открыть меню" }).click()
  const themes = page.getByRole("radiogroup", { name: THEME })
  await expect(themes.getByRole("radio", { name: "Системная" })).toBeChecked()
  await themes.getByText("Тёмная").click()
  await expect(themes.getByRole("radio", { name: "Тёмная" })).toBeChecked()
  await expectDark(page)
  await page.reload()
  await expectDark(page)
})
