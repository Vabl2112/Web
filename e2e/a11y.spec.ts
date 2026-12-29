import { randomUUID } from "node:crypto"
import { readFileSync } from "node:fs"
import { solidPng } from "./support/image"
import { expect, type Page, test } from "./support/test"
import { ADMIN, adminApi, Api, boardIsOn, messagingIsOn, newPerson, ordersAreOn, type Person, prepareCreator, registerConfirmed, signIn } from "./support/world"

// The site by ear, by keyboard and for weak eyes (ADR 0074): the rules of WCAG 2.2 AA that a machine can check, and what it cannot.
const AXE = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8")
const RULES = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]

const DESK = { viewport: { width: 1280, height: 900 }, colorScheme: "light" as const }
const PHONE = { viewport: { width: 375, height: 812 }, hasTouch: true, colorScheme: "dark" as const }

interface Violation {
  id: string
  nodes: { target: unknown[]; html: string }[]
}

/** What axe finds on the page as it is now, one line for each place. The name of the site is a logo, which has no rule of contrast. */
async function problems(page: Page): Promise<string[]> {
  await page.evaluate(AXE)
  // A window that fades in or out is half transparent, and so are its colours.
  await page.evaluate(() => Promise.allSettled(document.getAnimations().filter((one) => one.effect?.getTiming().iterations !== Infinity).map((one) => one.finished)))
  const violations = await page.evaluate(async (tags) => {
    const { axe } = window as unknown as { axe: { run(where: Document, options: object): Promise<{ violations: Violation[] }> } }
    return (await axe.run(document, { runOnly: tags })).violations.map(({ id, nodes }) => ({ id, nodes: nodes.map(({ target, html }) => ({ target, html })) }))
  }, RULES)
  const path = new URL(page.url()).pathname
  return violations.flatMap(({ id, nodes }) =>
    nodes.filter(({ html }) => !(id === "color-contrast" && html.endsWith(">EGG</span>"))).map(({ html }) => `${path}: ${id}: ${html.slice(0, 160)}`),
  )
}

test("the pages follow the rules that a machine can check, for each kind of person, in both themes", async ({ browser }) => {
  test.setTimeout(240_000)
  const creator = await prepareCreator("ear", { publish: true })
  const buyer = newPerson("earbuyer")
  await registerConfirmed(buyer)
  const buyerApi = await Api.login(buyer.email, buyer.password)
  const { items: listings } = await creator.api.ok<{ items: { id: string }[] }>(creator.api.get("/me/listings"))
  const listing = `/listings/${listings[0]!.id}`
  const showcase = `/creators/${creator.creatorId}`
  const photoMediaIds = [await creator.api.upload(solidPng("post", [47, 111, 143]))]
  await creator.api.ok(creator.api.post("/me/posts", { text: "Новая глазурь", photoMediaIds, listingIds: [] }), 201)
  await buyerApi.ok(buyerApi.put(`/creators/${creator.creatorId}/subscription`), [200, 204])
  const forBoth = ["/feed", "/cabinet/account"]
  if (await messagingIsOn()) {
    await buyerApi.ok(buyerApi.post("/conversations", { creatorId: creator.creatorId, text: "Здравствуйте!", clientMessageId: randomUUID() }))
    const { items } = await buyerApi.ok<{ items: { id: string }[] }>(buyerApi.get("/conversations"))
    forBoth.push(`/cabinet/messages/${items[0]!.id}`)
  }
  if (await ordersAreOn()) {
    const order = await buyerApi.ok<{ id: string }>(buyerApi.post("/orders", { creatorId: creator.creatorId, text: "Кружку к празднику." }))
    forBoth.push("/cabinet/orders", `/cabinet/orders/${order.id}`)
  }
  if (await boardIsOn()) forBoth.push("/cabinet/tenders")
  await (await adminApi()).dispose()
  await Promise.all([creator.api.dispose(), buyerApi.dispose()])

  const people: [Pick<Person, "email" | "password"> | null, string[]][] = [
    [null, ["/", "/creators", showcase, "/listings", listing, "/gallery", `/search?q=${encodeURIComponent("кружка")}`, "/login", "/register", "/privacy"]],
    [buyer, [...forBoth, "/cabinet/subscriptions", showcase, listing]],
    [creator.person, [...forBoth, "/cabinet", "/cabinet/listings", "/cabinet/portfolio", "/cabinet/posts", "/cabinet/profile", "/cabinet/statistics", "/cabinet/calculator"]],
    [ADMIN, ["/admin", "/admin/moderation", `/admin/moderation/${creator.creatorId}`, "/admin/people", "/admin/categories", "/admin/metrics", "/admin/search", "/admin/switches"]],
  ]
  const found: string[] = []
  for (const look of [DESK, PHONE]) {
    await Promise.all(
      people.map(async ([person, paths]) => {
        const page = await (await browser.newContext({ ...look, locale: "ru-RU" })).newPage()
        if (person) await signIn(page, person, "/cabinet/account")
        for (const path of paths) {
          await page.goto(path)
          await expect(page.getByRole("heading").first()).toBeVisible()
          // What the page reads after it has come, such as an order, changes what there is to check.
          await page.waitForLoadState("networkidle")
          found.push(...(await problems(page)))
        }
        await page.context().close()
      }),
    )
  }
  expect([...new Set(found)]).toEqual([])
})

test("the windows of the header have a name, and so do the buttons with what is written on them", async ({ browser }) => {
  const person = newPerson("earhead")
  await registerConfirmed(person)
  const page = await (await browser.newContext({ ...DESK, locale: "ru-RU" })).newPage()
  await signIn(page, person)
  await page.getByRole("button", { name: "Все города, выбрать город" }).click()
  await expect(page.getByRole("dialog", { name: "Выбор города" })).toBeVisible()
  expect(await problems(page)).toEqual([])
  await page.keyboard.press("Escape")
  await page.getByRole("button", { name: /^Уведомления/ }).click()
  await expect(page.getByRole("dialog", { name: "Уведомления" })).toBeVisible()
  expect(await problems(page)).toEqual([])
  await page.keyboard.press("Escape")
  await expect(page.getByRole("button", { name: `Меню аккаунта, ${person.name}` })).toBeVisible()
})

/** The contrast of the ring around what has the focus with the page behind it, as the eye sees both. */
const ringContrast = (page: Page) =>
  page.evaluate(() => {
    const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!
    const paint = (...colors: string[]) => {
      canvas.clearRect(0, 0, 1, 1)
      for (const color of colors) {
        canvas.fillStyle = color
        canvas.fillRect(0, 0, 1, 1)
      }
      const [red, green, blue] = [...canvas.getImageData(0, 0, 1, 1).data].map((value) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4))
      return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!
    }
    const behind = getComputedStyle(document.body).backgroundColor
    const ring = getComputedStyle(document.activeElement!).boxShadow.match(/[a-z]+\([^)]*\)(?= 0px 0px 0px 3px)/)?.[0]
    if (!ring) return 0
    const [one, other] = [paint(behind), paint(behind, ring)]
    return (Math.max(one, other) + 0.05) / (Math.min(one, other) + 0.05)
  })

test("a keyboard is enough: the ring is seen, a mistake takes the focus, and nothing hides under the bar of a listing", async ({ browser }) => {
  for (const colorScheme of ["light", "dark"] as const) {
    const page = await (await browser.newContext({ ...DESK, colorScheme, locale: "ru-RU" })).newPage()
    await page.goto("/login")
    await expect(page.getByRole("button", { name: "Войти" })).toBeEnabled()
    await page.getByLabel("Почта").focus()
    // The ring fades in.
    await expect.poll(() => ringContrast(page), { message: `the ring in the ${colorScheme} theme` }).toBeGreaterThanOrEqual(3)
    await page.keyboard.press("Enter")
    await expect(page.getByLabel("Почта")).toHaveAccessibleDescription("Введите адрес почты.")
    await expect(page.getByLabel("Почта")).toBeFocused()
    await expect.poll(() => ringContrast(page), { message: `the red ring in the ${colorScheme} theme` }).toBeGreaterThanOrEqual(3)
    await page.context().close()
  }

  const creator = await prepareCreator("earkeys", { publish: true })
  const { items: listings } = await creator.api.ok<{ items: { id: string }[] }>(creator.api.get("/me/listings"))
  await creator.api.dispose()
  const buyer = newPerson("earkeysbuyer")
  await registerConfirmed(buyer)

  const phone = await (await browser.newContext({ ...PHONE, locale: "ru-RU" })).newPage()
  await signIn(phone, buyer)
  await phone.goto(`/listings/${listings[0]!.id}`)
  const complain = phone.getByRole("main").getByRole("button", { name: "Пожаловаться" }).first()
  await expect(complain).toBeVisible()
  await complain.focus()
  const bar = phone.getByTestId("listing-bar")
  await expect
    .poll(async () => ((await complain.boundingBox())?.y ?? 9999) + ((await complain.boundingBox())?.height ?? 0) - ((await bar.boundingBox())?.y ?? 0))
    .toBeLessThanOrEqual(0)

  // A mistake that belongs to a group: the first reason takes the focus and says why.
  await phone.keyboard.press("Enter")
  const complaint = phone.getByRole("dialog")
  await complaint.getByRole("button", { name: "Отправить жалобу" }).press("Enter")
  await expect(complaint.getByRole("radiogroup", { name: "Причина жалобы" })).toHaveAccessibleDescription("Выберите причину.")
  await expect(complaint.getByRole("radio").first()).toBeFocused()

  // Backwards through a long page nothing goes under the header. Safari passes the links by, and at the end of a round nothing has the focus.
  await phone.goto("/listings")
  await phone.getByRole("contentinfo").getByRole("link").last().focus()
  const hidden: string[] = []
  for (let step = 0; step < 40; step += 1) {
    await phone.keyboard.press("Shift+Tab")
    hidden.push(
      ...(await phone.evaluate(async () => {
        const at = document.activeElement!
        const header = document.querySelector("header")!
        const under = () => at !== document.body && !header.contains(at) && at.getBoundingClientRect().top < header.getBoundingClientRect().bottom
        // Safari brings the page to what has the focus some frames later.
        for (let frame = 0; frame < 30 && under(); frame += 1) await new Promise(requestAnimationFrame)
        return under() ? [at.outerHTML.slice(0, 120)] : []
      })),
    )
  }
  expect(hidden).toEqual([])

  if (!(await boardIsOn())) return
  await phone.goto("/cabinet/tenders/new")
  await phone.getByRole("button", { name: "Разместить заявку" }).press("Enter")
  await expect(phone.getByLabel("Что вам нужно")).toBeFocused()
  await expect(phone.getByLabel("Что вам нужно")).toHaveAccessibleDescription(/Напишите, что вам нужно/)
})
