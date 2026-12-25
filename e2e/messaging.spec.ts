import { randomUUID } from "node:crypto"
import { type Locator, expect, test } from "@playwright/test"
import { type ImageFile, solidPng } from "./support/image"
import { Api, messagingIsOn, newPerson, prepareCreator, registerConfirmed, signIn } from "./support/world"

// AC-18, AC-22, AC-23 and AC-26 in the part of the web client. Two browsers, as two people.
test("a buyer writes, the creator answers, and the answer shows up by itself (AC-18, AC-22, AC-23, AC-26)", async ({ browser }) => {
  test.skip(!(await messagingIsOn()), "messaging is off in this backend")
  const creator = await prepareCreator("talk", { publish: true })
  const buyer = newPerson("buyer")
  await registerConfirmed(buyer)

  const buyerContext = await browser.newContext()
  const buyerPage = await buyerContext.newPage()
  const creatorContext = await browser.newContext()
  const creatorPage = await creatorContext.newPage()
  const sockets: string[] = []
  for (const page of [buyerPage, creatorPage]) page.on("websocket", (socket) => sockets.push(socket.url()))

  // A guest who presses "Написать" signs in and comes back to the open form (AC-18).
  await buyerPage.goto(`/creators/${creator.creatorId}`)
  await buyerPage.getByRole("link", { name: "Написать" }).click()
  await expect(buyerPage).toHaveURL(new RegExp(`/login\\?returnTo=.*write%3D${creator.creatorId}`))
  await buyerPage.getByLabel("Почта").fill(buyer.email)
  await buyerPage.getByLabel("Пароль").fill(buyer.password)
  await buyerPage.getByRole("button", { name: "Войти" }).click()
  await expect(buyerPage).toHaveURL(new RegExp(`/creators/${creator.creatorId}`))
  const form = buyerPage.getByRole("dialog")
  await expect(form).toBeVisible()
  await form.getByLabel("Напишите сообщение").fill("Здравствуйте! Кружка ещё есть?")
  await form.getByRole("button", { name: "Отправить" }).click()
  // The conversation opens in the chat window over the showcase, not on a page of its own (ADR 0019).
  const buyerChat = buyerPage.getByRole("dialog", { name: "Сообщения" })
  await expect(buyerChat.getByRole("list", { name: "Переписка" }).getByText("Здравствуйте! Кружка ещё есть?")).toBeVisible()
  await expect(buyerPage).toHaveURL(new RegExp(`/creators/${creator.creatorId}`))

  // The creator finds the conversation in the window, opened from the cabinet, with one unread, opens it and answers.
  await signIn(creatorPage, creator.person, "/cabinet")
  await creatorPage.getByRole("navigation", { name: "Разделы кабинета" }).getByRole("button", { name: /^Сообщения/ }).click()
  const creatorChat = creatorPage.getByRole("dialog", { name: "Сообщения" })
  const row = creatorChat.getByRole("button", { name: new RegExp(buyer.name) })
  await expect(row).toContainText("1")
  await row.click()
  await expect(creatorChat.getByRole("list", { name: "Переписка" }).getByText("Здравствуйте! Кружка ещё есть?")).toBeVisible()
  await creatorChat.getByLabel("Напишите сообщение").fill("Да, в наличии.")
  await creatorChat.getByRole("button", { name: "Отправить" }).click()
  await expect(creatorChat.getByRole("list", { name: "Переписка" }).getByText("Да, в наличии.")).toBeVisible()

  // The buyer did nothing: the answer comes by polling in at most 10 s (AC-22), and what the creator read counts as read (AC-23).
  await expect(buyerChat.getByRole("list", { name: "Переписка" }).getByText("Да, в наличии.")).toBeVisible({ timeout: 10_000 })
  const creatorApi = await Api.login(creator.person.email, creator.person.password)
  await expect
    .poll(async () => (await creatorApi.ok<{ unreadMessages: number }>(creatorApi.get("/me/inbox/summary"))).unreadMessages, { timeout: 10_000 })
    .toBe(0)
  await creatorApi.dispose()

  expect(sockets, "the web client keeps no long-lived connection (AC-26)").toEqual([])
  await Promise.all([buyerContext.close(), creatorContext.close()])
})

// Backend ADR 0016: nothing can be written to a conversation whose other side deleted the account. The history stays readable, the thread
// shows a note instead of the box to write in, and the API refuses the message in any case.
test("when the other side deleted the account the thread shows a note and no box to write in (ADR 0016)", async ({ page }) => {
  test.skip(!(await messagingIsOn()), "messaging is off in this backend")
  const creator = await prepareCreator("gone", { publish: true })
  const buyer = newPerson("buyer")
  await registerConfirmed(buyer)
  const buyerApi = await Api.login(buyer.email, buyer.password)
  const conversation = await buyerApi.ok<{ id: string }>(
    buyerApi.post("/conversations", { creatorId: creator.creatorId, text: "Здравствуйте! Вы ещё работаете?", clientMessageId: randomUUID() }),
  )

  await creator.api.ok(creator.api.delete("/me"), 204)

  await signIn(page, buyer)
  await page.getByRole("button", { name: /^Сообщения/ }).click()
  const chat = page.getByRole("dialog", { name: "Сообщения" })
  await chat.getByRole("button", { name: /Здравствуйте! Вы ещё работаете\?/ }).click()
  await expect(chat.getByRole("list", { name: "Переписка" }).getByText("Здравствуйте! Вы ещё работаете?")).toBeVisible()
  await expect(chat.getByText("Собеседник удалил аккаунт")).toBeVisible()
  await expect(chat.getByLabel("Напишите сообщение")).toHaveCount(0)

  const refused = await buyerApi.post(`/conversations/${conversation.id}/messages`, { text: "Ещё раз", clientMessageId: randomUUID() })
  expect(refused.status()).toBe(409)
  expect((await refused.json()).code).toBe("COUNTERPART_DELETED")
  await buyerApi.dispose()
})

// The link of the e-mail about a new message (`/messages/{id}`, `/cabinet/messages/{id}`) is not a page any more: it opens the chat window.
test("the address of a conversation from an e-mail opens the chat window on it (ADR 0019)", async ({ page }) => {
  test.skip(!(await messagingIsOn()), "messaging is off in this backend")
  const creator = await prepareCreator("mail-link", { publish: true })
  const buyer = newPerson("buyer")
  await registerConfirmed(buyer)
  const buyerApi = await Api.login(buyer.email, buyer.password)
  const conversation = await buyerApi.ok<{ id: string }>(
    buyerApi.post("/conversations", { creatorId: creator.creatorId, text: "Добрый день! Принимаете заказы?", clientMessageId: randomUUID() }),
  )
  await buyerApi.dispose()

  await signIn(page, buyer)
  await page.goto(`/messages/${conversation.id}`)
  const chat = page.getByRole("dialog", { name: "Сообщения" })
  await expect(chat.getByRole("list", { name: "Переписка" }).getByText("Добрый день! Принимаете заказы?")).toBeVisible()
  await expect(page).toHaveURL(/\/$/)

  // A wide window has the list beside the conversation, the open one marked, and needs no way back.
  const row = chat.getByRole("button", { name: /Добрый день! Принимаете заказы\?/ })
  await expect(row).toBeVisible()
  await expect(row).toHaveAttribute("aria-current", "true")
  await expect(chat.getByRole("button", { name: "Все диалоги" })).toHaveCount(0)
  // A phone has one at a time: "Все диалоги" leads back to the list, and closing the window leaves the page as it is.
  await page.setViewportSize({ width: 375, height: 812 })
  await expect(row).toHaveCount(0)
  await chat.getByRole("button", { name: "Все диалоги" }).click()
  await expect(row).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(chat).toHaveCount(0)
})

// A buyer has no showcase: the old address of the cabinet's messages opens the window over "Подписки", not over "Стать мастером".
test("the cabinet's address of the messages opens the window over the subscriptions of a buyer (ADR 0019)", async ({ page }) => {
  test.skip(!(await messagingIsOn()), "messaging is off in this backend")
  const buyer = newPerson("cab-buyer")
  await registerConfirmed(buyer)

  await signIn(page, buyer)
  await page.goto("/cabinet/messages")
  await expect(page.getByRole("dialog", { name: "Сообщения" })).toBeVisible()
  await expect(page).toHaveURL(/\/cabinet\/subscriptions$/)
})

/** Pastes a picture into the box, as Ctrl + V does after a screenshot. */
async function pastePhoto(box: Locator, file: ImageFile): Promise<void> {
  await box.evaluate(
    (element, { name, type, base64 }) => {
      const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
      const clipboardData = new DataTransfer()
      clipboardData.items.add(new File([bytes], name, { type }))
      // Firefox leaves out the `clipboardData` that the constructor of a `ClipboardEvent` is given.
      const event = new Event("paste", { bubbles: true, cancelable: true })
      Object.defineProperty(event, "clipboardData", { value: clipboardData })
      element.dispatchEvent(event)
    },
    { name: file.name, type: file.mimeType, base64: file.buffer.toString("base64") },
  )
}

// ADR 0052: photos go with a message, the first one too, and need no words; they go away with the account of the person who sent them.
test("a buyer sends photos with the first message, the creator answers with a pasted one, a deleted account takes its photos along (AC-76)", async ({ browser }) => {
  test.skip(!(await messagingIsOn()), "messaging is off in this backend")
  const creator = await prepareCreator("photos", { publish: true })
  const buyer = newPerson("sketcher")
  await registerConfirmed(buyer)

  const buyerPage = await (await browser.newContext()).newPage()
  await signIn(buyerPage, buyer, `/creators/${creator.creatorId}`)
  await buyerPage.getByRole("button", { name: "Написать", exact: true }).click()
  const form = buyerPage.getByRole("dialog", { name: "Написать мастеру" })
  const submit = form.getByRole("button", { name: "Отправить" })
  await expect(submit).toBeDisabled()
  const files = [1, 2, 3, 4, 5, 6].map((at) => solidPng(`sketch${at}`, [40 * at, 120, 40]))
  await form.locator('input[type="file"]').setInputFiles(files)
  const chosen = form.getByRole("list", { name: "Выбранные фото" })
  await expect(chosen.getByRole("listitem")).toHaveCount(5)
  await expect(form.getByText("Не больше 5 фото: лишние не добавлены.")).toBeVisible()
  await expect(form.getByRole("button", { name: "Добавить фото" })).toBeDisabled()
  for (const at of [5, 4, 3]) await form.getByRole("button", { name: `Убрать фото ${at}` }).click()
  await expect(chosen.getByRole("listitem")).toHaveCount(2)
  await submit.click()

  // Both photos are in the bubble without a word; one opens over the chat, and Esc closes the photo, not the chat.
  const buyerChat = buyerPage.getByRole("dialog", { name: "Сообщения" })
  const talk = buyerChat.getByRole("list", { name: "Переписка" })
  await talk.getByRole("button", { name: "Открыть фото 2 из 2" }).click()
  const viewer = buyerPage.getByRole("dialog", { name: "Фото, 2 из 2" })
  await expect(viewer).toBeVisible()
  // The photo takes the keys over a moment after it is drawn, sooner than a person can press one but not sooner than a test can.
  await buyerPage.evaluate(() => new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn))))
  await buyerPage.keyboard.press("Escape")
  await expect(viewer).toHaveCount(0)
  await expect(buyerChat).toBeVisible()

  // The list of the creator says what came; the creator pastes a photo and adds words.
  const creatorPage = await (await browser.newContext()).newPage()
  await signIn(creatorPage, creator.person, "/cabinet")
  await creatorPage.getByRole("navigation", { name: "Разделы кабинета" }).getByRole("button", { name: /^Сообщения/ }).click()
  const creatorChat = creatorPage.getByRole("dialog", { name: "Сообщения" })
  const row = creatorChat.getByRole("button", { name: new RegExp(buyer.name) })
  await expect(row).toContainText("Фото (2)")
  await row.click()
  const thread = creatorChat.getByRole("list", { name: "Переписка" })
  await expect(thread.getByRole("button", { name: /^Открыть фото/ })).toHaveCount(2)
  const box = creatorChat.getByLabel("Напишите сообщение")
  await box.fill("Вот так?")
  await pastePhoto(box, solidPng("answer", [200, 60, 60]))
  await expect(creatorChat.getByRole("list", { name: "Выбранные фото" }).getByRole("listitem")).toHaveCount(1)
  // The box to write in has grown; the end of the thread is still in view.
  await expect(thread.locator("time").last()).toBeInViewport()
  await creatorChat.getByRole("button", { name: "Отправить" }).click()
  await expect(thread.getByRole("button", { name: "Открыть фото 1 из 1" })).toBeVisible()
  await expect(creatorChat.getByRole("list", { name: "Выбранные фото" })).toHaveCount(0)
  await expect(talk.getByText("Вот так?")).toBeVisible({ timeout: 10_000 })
  await expect(talk.getByRole("button", { name: "Открыть фото 1 из 1" })).toBeVisible()

  // The photos of the buyer go with the account, the photo of the creator stays.
  const buyerApi = await Api.login(buyer.email, buyer.password)
  await buyerApi.ok(buyerApi.delete("/me"), 204)
  await buyerApi.dispose()
  await expect(async () => {
    await creatorPage.goto("/cabinet/messages")
    await creatorChat.getByRole("button", { name: /Вот так\?/ }).click()
    await expect(thread.getByText("Фото удалены (2)")).toBeVisible({ timeout: 2000 })
  }).toPass({ timeout: 30_000 })
  await expect(thread.getByRole("button", { name: /^Открыть фото/ })).toHaveCount(1)
})

/** Drops files on an element, as a person does from a folder. */
async function dropFiles(target: Locator, files: { name: string; mimeType: string; buffer: Buffer }[]): Promise<boolean> {
  return target.evaluate(
    (element, sent) => {
      const dataTransfer = new DataTransfer()
      for (const { name, type, base64 } of sent) {
        dataTransfer.items.add(new File([Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))], name, { type }))
      }
      const fire = (type: string) => element.dispatchEvent(new DragEvent(type, { dataTransfer, bubbles: true, cancelable: true }))
      fire("dragenter")
      fire("dragover")
      return !fire("drop")
    },
    files.map((file) => ({ name: file.name, type: file.mimeType, base64: file.buffer.toString("base64") })),
  )
}

test("files dropped anywhere on the chat become photos, and a file that is not a picture is named (AC-76)", async ({ page }) => {
  test.skip(!(await messagingIsOn()), "messaging is off in this backend")
  const creator = await prepareCreator("drop-photo", { publish: true })
  const buyer = newPerson("dropper")
  await registerConfirmed(buyer)

  await signIn(page, buyer, `/creators/${creator.creatorId}`)
  await page.getByRole("button", { name: "Написать", exact: true }).click()
  const form = page.getByRole("dialog", { name: "Написать мастеру" })
  await form.getByLabel("Напишите сообщение").fill("Посмотрите")
  const note = { name: "note.txt", mimeType: "text/plain", buffer: Buffer.from("text") }
  const taken = await dropFiles(form.getByRole("heading", { name: "Написать мастеру" }), [solidPng("dropped", [90, 10, 90]), note])

  expect(taken, "the browser must not open the file in place of the page").toBe(true)
  await expect(form.getByRole("list", { name: "Выбранные фото" }).getByRole("listitem")).toHaveCount(1)
  await expect(form.getByText("«note.txt» не добавлен.")).toBeVisible()
  await form.getByRole("button", { name: "Отправить" }).click()
  const talk = page.getByRole("dialog", { name: "Сообщения" }).getByRole("list", { name: "Переписка" })
  await expect(talk.getByRole("button", { name: "Открыть фото 1 из 1" })).toBeVisible()
})

// A photo that another message has used, or that waited for more than a day, is refused in words that say what to do.
test("a photo that is gone by the time of sending is named, and the message is not lost (AC-76)", async ({ page }) => {
  test.skip(!(await messagingIsOn()), "messaging is off in this backend")
  const creator = await prepareCreator("late-photo", { publish: true })
  const buyer = newPerson("late")
  await registerConfirmed(buyer)

  await signIn(page, buyer, `/creators/${creator.creatorId}`)
  await page.getByRole("button", { name: "Написать", exact: true }).click()
  const form = page.getByRole("dialog", { name: "Написать мастеру" })
  await form.getByLabel("Напишите сообщение").fill("Такой оттенок")
  const uploaded = page.waitForResponse((response) => response.url().endsWith("/v1/media"))
  await form.locator('input[type="file"]').setInputFiles([solidPng("shade", [10, 90, 90])])
  const { id } = (await (await uploaded).json()) as { id: string }
  const other = await prepareCreator("first-photo", { publish: true })
  const buyerApi = await Api.login(buyer.email, buyer.password)
  await buyerApi.ok(buyerApi.post("/conversations", { creatorId: other.creatorId, photoMediaIds: [id], clientMessageId: randomUUID() }), 201)
  await buyerApi.dispose()

  await form.getByRole("button", { name: "Отправить" }).click()
  await expect(form.getByText("Одно из фото больше недоступно")).toBeVisible()
  await expect(form.getByLabel("Напишите сообщение")).toHaveValue("Такой оттенок")
  await form.getByRole("button", { name: "Убрать фото 1" }).click()
  await form.getByRole("button", { name: "Отправить" }).click()
  await expect(page.getByRole("dialog", { name: "Сообщения" }).getByText("Такой оттенок").last()).toBeVisible()
})

test("a message written without a network is not lost and is sent once when the network is back", async ({ page, context }) => {
  test.skip(!(await messagingIsOn()), "messaging is off in this backend")
  const creator = await prepareCreator("offline", { publish: true })
  await creator.api.dispose()
  const person = newPerson("offline-buyer")
  await registerConfirmed(person)
  await signIn(page, person, `/creators/${creator.creatorId}`)
  await page.getByRole("button", { name: "Написать" }).click()
  await page.getByRole("dialog").getByLabel("Напишите сообщение").fill("Первое сообщение.")
  await page.getByRole("dialog").getByRole("button", { name: "Отправить" }).click()
  const chat = page.getByRole("dialog", { name: "Сообщения" })
  const thread = chat.getByRole("list", { name: "Переписка" })
  await expect(thread.getByText("Первое сообщение.")).toBeVisible()

  await context.setOffline(true)
  const box = chat.getByLabel("Напишите сообщение")
  await box.fill("Написано в метро.")
  await chat.getByRole("button", { name: "Отправить" }).click()
  await expect(chat.getByRole("alert").first()).toBeVisible()
  await expect(box).toHaveValue("Написано в метро.")

  await context.setOffline(false)
  await chat.getByRole("button", { name: "Отправить" }).click()
  await expect(thread.getByText("Написано в метро.")).toBeVisible()
  await expect(box).toHaveValue("")
  await page.waitForTimeout(6_000)
  await expect(thread.getByText("Написано в метро.")).toHaveCount(1)
})
