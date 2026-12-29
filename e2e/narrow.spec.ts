import { type Page, expect, test } from "./support/test"
import { newPerson, prepareCreator, publishCreator, registerConfirmed, signIn } from "./support/world"

// ADR 0079: the narrowest phone, where a word had no room and was broken, and the narrowest computer, where the numbers were.
const PHONE = { width: 320, height: 568 }
const COMPUTER = { width: 1024, height: 700 }

/** The words of the page that begin in one line and end in the next one. A hyphen may end a line, a letter may not. */
const brokenWords = (page: Page) =>
  page.locator("body").evaluate((body) => {
    const found: string[] = []
    const texts = document.createTreeWalker(body, NodeFilter.SHOW_TEXT)
    for (let node = texts.nextNode(); node; node = texts.nextNode()) {
      if (!node.parentElement?.checkVisibility({ visibilityProperty: true }) || node.parentElement.closest("script, style, .sr-only")) continue
      for (const word of node.textContent!.matchAll(/[\p{L}\d]+/gu)) {
        const range = document.createRange()
        range.setStart(node, word.index)
        range.setEnd(node, word.index + word[0].length)
        if (new Set([...range.getClientRects()].map((box) => Math.round(box.top))).size > 1) found.push(word[0])
      }
    }
    return found
  })

/** The texts of [selector] that take more than one line. */
const inTwoLines = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((elements) =>
    elements.flatMap((element) => {
      const range = document.createRange()
      range.selectNodeContents(element)
      return new Set([...range.getClientRects()].filter((box) => box.width > 0).map((box) => Math.round(box.top))).size > 1 ? [element.textContent] : []
    }),
  )

test("on the narrowest phone no word is broken and nothing is cut (ADR 0079)", async ({ browser }) => {
  const creator = await prepareCreator("narrow")
  const { api } = creator
  // Without a price the listing says «По договорённости», the longest thing that stands beside the buttons.
  const { category } = await api.ok<{ category: { id: string } }>(api.get("/me/creator-profile"))
  const free = await api.ok<{ id: string }>(
    api.post("/me/listings", { type: "MADE_TO_ORDER", leadTimeDays: 14, title: "Сервиз на заказ", description: "Обсудим форму и цвет.", categoryId: category.id, deliveryAvailable: false }),
    201,
  )
  await publishCreator(creator)
  const page = await (await browser.newContext({ viewport: PHONE, hasTouch: true, isMobile: true })).newPage()

  await page.goto(`/listings/${free.id}`)
  await expect(page.getByTestId("listing-bar").getByRole("link", { name: "Написать" })).toBeInViewport()
  expect(await brokenWords(page), "the page of a listing").toEqual([])

  await page.goto("/")
  await expect(page.getByRole("contentinfo")).toBeVisible()
  expect(await brokenWords(page), "the front page").toEqual([])

  for (const path of ["/creators", "/listings", "/gallery"]) {
    await page.goto(path)
    const lead = page.locator("main h1 + p").first()
    await expect(lead).toBeVisible()
    expect(await lead.evaluate((line) => line.scrollHeight - line.clientHeight), `${path}: the words are cut`).toBeLessThanOrEqual(1)
  }
  const ends = await page.locator("footer a").evaluateAll((links) => Math.max(...links.map((link) => link.getBoundingClientRect().right)))
  expect(ends, "the longest link of the footer keeps its distance from the edge").toBeLessThanOrEqual(PHONE.width - 12)

  await signIn(page, creator.person, "/cabinet/listings")
  await expect(page.getByText("Сервиз на заказ")).toBeVisible()
  expect(await brokenWords(page), "the listings of the cabinet").toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
})

test("on the narrowest computer the numbers of the front page and the links of the header are in one line (ADR 0079)", async ({ browser }) => {
  const person = { ...newPerson("narrow-name"), name: "Константин Константинопольский" }
  await registerConfirmed(person)
  const page = await (await browser.newContext({ viewport: COMPUTER })).newPage()

  // The front page of a guest has the numbers.
  await page.goto("/")
  await expect(page.locator("main dl dd").first()).toBeVisible()
  expect(await inTwoLines(page, "main dl dd")).toEqual([])

  // A signed-in person has the most controls in the header.
  await signIn(page, person, "/")
  await expect(page.locator("header nav a").first()).toBeVisible()
  expect(await inTwoLines(page, "header nav a")).toEqual([])
  const boxes = await page.locator("header").first().locator("a:visible, button:visible").evaluateAll((all) =>
    all.map((one) => one.getBoundingClientRect()).map(({ left, right }) => ({ left, right })).sort((a, b) => a.left - b.left),
  )
  for (let i = 1; i < boxes.length; i++) expect(boxes[i]!.left - boxes[i - 1]!.right, `a gap before control ${i}`).toBeGreaterThanOrEqual(0)
})
