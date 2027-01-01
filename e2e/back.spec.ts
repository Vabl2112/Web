import { type Page, expect, test } from "./support/test"
import { Api, type Creator, newPerson, ordersAreOn, prepareCreator, registerConfirmed, signIn } from "./support/world"

// ADR 0085: «Назад» of a phone closes the window on top, and a link of somebody else says who is signed in.

declare global {
  interface Window {
    pressBack?: () => boolean
    /** How many windows wait for «Назад» now. */
    waitingForBack?: () => number
  }
}

/**
 * A browser on a computer has no «Назад» that asks the windows first, and an old one has no `CloseWatcher` at all. So the page gets one that
 * works as the browser's does, and `pressBack`: the watcher made last answers, or nobody does and the page would be left.
 */
async function withBackOfPhone(page: Page) {
  await page.addInitScript(() => {
    const all: { onclose: (() => void) | null }[] = []
    const drop = (one: object) => {
      const at = all.findIndex((watcher) => watcher === one)
      if (at >= 0) all.splice(at, 1)
    }
    class PhoneWatcher {
      onclose: (() => void) | null = null
      constructor() {
        all.push(this)
      }
      destroy() {
        drop(this)
      }
    }
    Object.assign(window, { CloseWatcher: PhoneWatcher })
    window.waitingForBack = () => all.length
    window.pressBack = () => {
      const last = all.pop()
      last?.onclose?.()
      return last !== undefined
    }
  })
}

/** The page of the only listing of the showcase. */
async function pageOfListing(creator: Creator): Promise<string> {
  const { items } = await creator.api.ok<{ items: { id: string }[] }>(creator.api.get("/me/listings"))
  return `/listings/${items[0]!.id}`
}

/** A window fades before it is gone from the page, and its watcher with it. */
const expectWaiting = (page: Page, windows: number) => expect.poll(() => page.evaluate(() => window.waitingForBack!())).toBe(windows)

/** Presses «Назад»; whether a window took it. */
const back = (page: Page) => page.evaluate(() => window.pressBack!())

test.use({ viewport: { width: 390, height: 844 } })

test("«Назад» closes a photo, the filters, the menu and a list, and the page stays (ADR 0085)", async ({ page }) => {
  const creator = await prepareCreator("backphoto", { publish: true })
  await withBackOfPhone(page)
  const address = await pageOfListing(creator)
  await page.goto(address)
  const photo = page.getByRole("button", { name: /^Открыть фото/ }).first()
  await expect(async () => {
    // By a key: Safari gives a button no focus for a click, so there would be none to return.
    await photo.press("Enter")
    await expect(page.getByRole("dialog")).toBeVisible({ timeout: 2000 })
  }).toPass()
  expect(await back(page)).toBe(true)
  await expect(page.getByRole("dialog")).toBeHidden()
  await expect(photo).toBeFocused()
  await expect(page).toHaveURL(address)
  // Nothing is open: the next one leaves the page.
  await expectWaiting(page, 0)

  await page.getByRole("button", { name: "Открыть меню" }).click()
  await expect(page.getByRole("dialog", { name: "Меню" })).toBeVisible()
  expect(await back(page)).toBe(true)
  await expect(page.getByRole("dialog")).toBeHidden()

  await page.goto("/listings")
  await page.getByRole("button", { name: "Фильтры" }).click()
  const filters = page.getByRole("dialog", { name: "Фильтры" })
  await filters.getByRole("combobox").first().click()
  await expect(page.getByRole("listbox")).toBeVisible()
  expect(await back(page), "the list inside the window goes first").toBe(true)
  await expect(page.getByRole("listbox")).toBeHidden()
  await expect(filters).toBeVisible()
  await expectWaiting(page, 1)
  expect(await back(page)).toBe(true)
  await expect(filters).toBeHidden()
  await expectWaiting(page, 0)
})

test("«Назад» closes the window of an order with what is written in it, and the chat keeps its own way back (ADR 0085)", async ({ page }) => {
  test.skip(!(await ordersAreOn()), "the orders are off on this stand")
  const creator = await prepareCreator("backorder", { publish: true })
  const buyer = newPerson("backbuyer")
  await registerConfirmed(buyer)
  await withBackOfPhone(page)
  const address = await pageOfListing(creator)
  await signIn(page, buyer, address)
  await page.getByRole("button", { name: "Заказать", exact: true }).first().click()
  await page.getByLabel("Что нужно сделать").fill("Две кружки с синей глазурью")
  expect(await back(page)).toBe(true)
  await expect(page.getByRole("dialog")).toBeHidden()
  await page.getByRole("button", { name: "Заказать", exact: true }).first().click()
  await expect(page.getByLabel("Что нужно сделать")).toHaveValue("Две кружки с синей глазурью")
  await page.getByRole("button", { name: "Отправить запрос" }).click()

  // The chat of a phone stands in the history of the browser: no watcher takes «Назад» away from it.
  await expect(page.getByRole("dialog", { name: "Сообщения" })).toBeVisible()
  await expectWaiting(page, 0)
  await page.goBack()
  await expect(page.getByRole("dialog")).toBeHidden()
  await expect(page).toHaveURL(address)
})

test("a link of another account says who is signed in and leads to the other one (ADR 0085)", async ({ page }) => {
  test.skip(!(await ordersAreOn()), "the orders are off on this stand")
  const creator = await prepareCreator("twoaccounts", { publish: true })
  const buyer = newPerson("firstaccount")
  const other = newPerson("secondaccount")
  await Promise.all([registerConfirmed(buyer), registerConfirmed(other)])
  const api = await Api.login(buyer.email, buyer.password)
  const order = await api.ok<{ id: string }>(api.post("/orders", { creatorId: creator.creatorId, text: "Кружка на подарок" }), 201)

  await signIn(page, other, `/cabinet/orders/${order.id}`)
  const alert = page.getByRole("alert").filter({ hasText: "Заказ не найден." })
  await expect(alert).toContainText(`сейчас вы вошли как ${other.email}`)
  await alert.getByRole("button", { name: "Войти в другой аккаунт" }).click()

  await expect(page).toHaveURL(/\/login\?returnTo=/)
  await page.getByLabel("Почта").fill(buyer.email)
  await page.getByLabel("Пароль", { exact: true }).fill(buyer.password)
  await page.getByRole("button", { name: "Войти", exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/cabinet/orders/${order.id}`))
  await expect(page.getByText("Кружка на подарок").first()).toBeVisible()
})
