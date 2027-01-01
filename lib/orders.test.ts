import { describe, expect, it, vi } from "vitest"
import {
  type Order,
  actionLabel,
  buyerRatingText,
  dateOrNothing,
  formatOrderDate,
  formatOrderMoment,
  isOverdue,
  mayOrderAgain,
  historyOf,
  orderTextProblem,
  orderSubjectOf,
  orderTitleOf,
  parseOrderListState,
  parseOrderRole,
  reasonBody,
  reasonProblem,
  requiredPrice,
  showcasePriceOf,
  stepFormOf,
  waitingOrdersOf,
  waitingText,
  hasStarted,
  waitsForOther,
} from "@/lib/orders"

const order: Order = {
  id: "0192f1c6-9999-7000-8000-000000000009",
  state: "REQUESTED",
  initiator: "BUYER",
  myRole: "CREATOR",
  counterpart: { deleted: false, name: "Anna" },
  creatorId: "0192f1c6-2a7e-7d3a-9d6c-5b1f3a0c4e11",
  conversationId: "0192f1c6-8888-7000-8000-000000000008",
  text: "Two mugs in blue, please.",
  currency: "RUB",
  createdAt: "2026-12-08T10:00:00Z",
  actions: ["ACCEPT", "DECLINE"],
}

describe("formatOrderMoment", () => {
  it("tells the day and the hour in the time zone asked for, in the same words on every computer (ADR 0067)", () => {
    expect(formatOrderMoment("2026-12-25T21:05:00Z", "Europe/Moscow")).toBe("26 декабря в 00:05")
    expect(formatOrderMoment("2026-12-25T21:05:00Z", "Asia/Vladivostok")).toBe("26 декабря в 07:05")
    expect(formatOrderMoment("2026-12-25T21:05:00Z", "Europe/Moscow", new Date("2027-12-20T00:00:00Z"))).toBe("26 декабря 2026 в 00:05")
    const closing = { state: "REQUESTED", actions: ["ACCEPT"], myRole: "CREATOR", autoCloseAt: "2026-12-25T21:05:00Z" } as const
    expect(waitingText({ ...closing, actions: [...closing.actions] }, "Europe/Moscow")).toBe("Ждёт вашего ответа до 26 декабря в 00:05.")
  })
})

describe("orders", () => {
  it("names the steps: the author withdraws a waiting order and cancels an accepted one", () => {
    expect(actionLabel("ACCEPT", order)).toBe("Назвать цену")
    expect(actionLabel("ACCEPT", { state: "REQUESTED", myRole: "BUYER" })).toBe("Принять")
    expect(actionLabel("DECLINE", order)).toBe("Отклонить")
    expect(actionLabel("CANCEL", order)).toBe("Отозвать")
    expect(actionLabel("CANCEL", { state: "ACCEPTED" })).toBe("Отменить")
    expect(actionLabel("MARK_READY", order)).toBe("Готово")
    expect(actionLabel("COMPLETE", order)).toBe("Получено")
  })

  it("lets the buyer agree to the price of the master or refuse it (ADR 0063)", () => {
    const proposed: Order = { ...order, myRole: "BUYER", priceMinor: 350000, proposedAt: "2026-12-08T11:00:00Z" }
    expect(actionLabel("ACCEPT", proposed)).toBe("Согласиться")
    expect(actionLabel("DECLINE", proposed)).toBe("Отказаться")
    expect(stepFormOf("ACCEPT", proposed)).toBe("none")
    expect(waitingText(proposed)).toBe("Мастер назвал цену. Ждёт вашего согласия.")
    expect(waitingText({ ...proposed, myRole: "CREATOR", actions: ["CANCEL"] })).toBe("Ждёт согласия покупателя.")
    const agreed: Order = { ...proposed, state: "ACCEPTED", acceptedAt: "2026-12-08T12:00:00Z" }
    expect(historyOf(agreed).map((event) => event.label)).toEqual(["Запрос покупателя", "Мастер назвал цену", "Покупатель согласился, заказ в работе"])
  })

  it("knows the price the buyer has seen: that of a ready product, not the lowest one of a service", () => {
    const listing = { id: order.id, title: "Кружка", type: "READY_PRODUCT" as const, priceMinor: 250000 }
    expect(showcasePriceOf({ listing })).toBe(250000)
    expect(showcasePriceOf({ listing: { ...listing, type: "SERVICE" } })).toBeUndefined()
    expect(showcasePriceOf({})).toBeUndefined()
  })

  it("asks a price only of a master who accepts a request, and a reason to cancel an accepted order", () => {
    expect(stepFormOf("ACCEPT", order)).toBe("price")
    expect(stepFormOf("ACCEPT", { ...order, initiator: "CREATOR", myRole: "BUYER" })).toBe("none")
    expect(stepFormOf("DECLINE", order)).toBe("reason")
    expect(stepFormOf("CANCEL", order)).toBe("none")
    expect(stepFormOf("CANCEL", { ...order, state: "READY" })).toBe("required-reason")
    expect(stepFormOf("COMPLETE", { ...order, state: "READY" })).toBe("confirm")
    expect(stepFormOf("MARK_READY", { ...order, state: "ACCEPTED" })).toBe("confirm")
  })

  it("says that the date has passed for an order in work and for terms without an answer, from the day after it (ADR 0064, 0068)", () => {
    expect(isOverdue({ state: "REQUESTED", dueDate: "2026-12-25" }, "2026-12-26")).toBe(true)
    expect(isOverdue({ state: "DECLINED", dueDate: "2026-12-25" }, "2026-12-26")).toBe(false)
    expect(isOverdue({ state: "ACCEPTED", dueDate: "2026-12-25" }, "2026-12-26")).toBe(true)
    expect(isOverdue({ state: "ACCEPTED", dueDate: "2026-12-26" }, "2026-12-26")).toBe(false)
    expect(isOverdue({ state: "ACCEPTED" }, "2026-12-26")).toBe(false)
    expect(isOverdue({ state: "READY", dueDate: "2026-12-25" }, "2026-12-26")).toBe(false)
  })

  it("offers the rating and another order to the buyer who has received one, while the showcase is there (ADR 0064)", () => {
    const received = { state: "COMPLETED", myRole: "BUYER", counterpart: { deleted: false, creatorId: "c" } } as const
    expect(mayOrderAgain(received)).toBe(true)
    expect(mayOrderAgain({ ...received, state: "READY" })).toBe(false)
    expect(mayOrderAgain({ ...received, myRole: "CREATOR" })).toBe(false)
    expect(mayOrderAgain({ ...received, counterpart: { deleted: false } })).toBe(false)
  })

  it("reads the tabs from the address", () => {
    expect(parseOrderRole(undefined, true)).toBe("CREATOR")
    expect(parseOrderRole(undefined, false)).toBe("BUYER")
    expect(parseOrderRole("BUYER", true)).toBe("BUYER")
    expect(parseOrderRole("ADMIN", false)).toBe("BUYER")
    expect(parseOrderListState("CLOSED")).toBe("CLOSED")
    expect(parseOrderListState("anything")).toBe("ACTIVE")
  })

  it("checks the text, the price and the reason before sending", () => {
    expect(orderTextProblem("  ")).toBe("Опишите, что нужно сделать.")
    expect(orderTextProblem("x".repeat(2001))).toBe("Текст длиннее 2000 символов.")
    expect(orderTextProblem("Mugs")).toBeNull()
    expect(requiredPrice("")).toEqual({ problem: "Укажите цену." })
    expect(requiredPrice("abc")).toEqual({ problem: "Цена — число рублей, например 1500 или 1500,50." })
    expect(requiredPrice("1 500,50")).toEqual({ minor: 150050 })
    expect(reasonProblem("", true)).toBe("Укажите причину.")
    expect(reasonProblem("", false)).toBeNull()
    expect(reasonBody("  Late.  ")).toEqual({ reason: "Late." })
    expect(reasonBody("   ")).toEqual({})
    expect(dateOrNothing("")).toBeUndefined()
    expect(dateOrNothing("2026-12-20")).toBe("2026-12-20")
  })

  it("shows a calendar date as it is, whatever the time zone", () => {
    expect(formatOrderDate("2026-12-20")).toBe("20 декабря 2026 г.")
  })

  it("tells the history and who closed the order", () => {
    const cancelled: Order = {
      ...order,
      state: "CANCELLED",
      acceptedAt: "2026-12-08T11:00:00Z",
      closedAt: "2026-12-09T11:00:00Z",
      closedBy: "BUYER",
      closeReason: "Changed my mind.",
      actions: [],
    }
    expect(historyOf(cancelled).map((event) => event.label)).toEqual(["Запрос покупателя", "Принят в работу", "Отменён покупателем"])
    expect(historyOf(cancelled)[2]?.note).toBe("Changed my mind.")
    expect(historyOf({ ...cancelled, state: "EXPIRED", closedBy: "SYSTEM" })[2]?.label).toBe("Без ответа автоматически")
    expect(historyOf({ ...cancelled, closedBy: "CREATOR" })[2]?.label).toBe("Отменён вами")
  })

  it("starts the history of an order of the board with the choice (ADR 0047)", () => {
    const chosen: Order = { ...order, state: "ACCEPTED", initiator: "CREATOR", acceptedAt: order.createdAt, tenderId: "0192f1c6-aaaa-7000-8000-00000000000a" }
    expect(orderTitleOf(chosen)).toBe("Заказ по заявке")
    expect(historyOf(chosen).map((event) => event.label)).toEqual(["Покупатель выбрал отклик мастера"])
    expect(orderTitleOf(order)).toBe("Запрос заказа")
    expect(orderTitleOf({ initiator: "CREATOR" })).toBe("Предложение заказа")
    // Once both sides have agreed it is no request any more (ADR 0078).
    expect(orderTitleOf({ initiator: "BUYER", acceptedAt: order.createdAt })).toBe("Заказ")
    expect(orderTitleOf({ initiator: "CREATOR", acceptedAt: order.createdAt })).toBe("Заказ")
  })

  it("names an order in a list by its listing, by the title of the request of the board, or by who started it", () => {
    const listing = { id: order.id, title: "Кружка", type: "READY_PRODUCT" as const }
    expect(orderSubjectOf({ ...order, listing, text: "Две штуки." })).toEqual({ title: "Кружка", text: "Две штуки." })
    expect(orderSubjectOf({ initiator: "CREATOR", tenderId: order.id, text: "Шесть тарелок\n\nБелые.\nС каймой." })).toEqual({ title: "Шесть тарелок", text: "Белые.\nС каймой." })
    expect(orderSubjectOf({ initiator: "BUYER", text: "Две чашки." })).toEqual({ title: "Запрос заказа", text: "Две чашки." })
  })

  it("says what the order waits for, from the caller's side", () => {
    expect(waitingText(order)).toBe("Ждёт вашего ответа.")
    expect(waitingText({ ...order, actions: ["CANCEL"] })).toBe("Ждёт ответа покупателя.")
    expect(waitingText({ ...order, myRole: "BUYER", actions: ["CANCEL"] })).toBe("Ждёт ответа мастера.")
    expect(waitingText({ ...order, state: "READY", myRole: "BUYER", actions: ["COMPLETE", "CANCEL"] })).toContain("Подтвердите получение")
    expect(waitingText({ ...order, state: "COMPLETED", actions: [] })).toBeNull()
  })

  it("does not promise an answer of somebody who is suspended (ADR 0083)", () => {
    const silent = { ...order, counterpart: { deleted: false, suspended: true }, actions: ["CANCEL" as const] }
    const at = { autoCloseAt: "2026-12-25T21:05:00Z" }
    const master = "Аккаунт мастера приостановлен администрацией, поэтому ответа сейчас не будет."
    expect(waitingText({ ...silent, ...at, myRole: "BUYER" }, "Europe/Moscow")).toBe(`${master} Заказ закроется сам 26 декабря в 00:05.`)
    expect(waitingText({ ...silent, state: "ACCEPTED", myRole: "BUYER" })).toBe(`${master} Заказ можно отменить.`)
    expect(waitingText({ ...silent, ...at, state: "READY", myRole: "CREATOR" }, "Europe/Moscow")).toContain("Аккаунт покупателя приостановлен")
    expect(waitingText({ ...silent, state: "READY", myRole: "BUYER", actions: ["COMPLETE"] })).toContain("Подтвердите получение")
    expect(waitingText({ ...silent, state: "CANCELLED", actions: [] })).toBeNull()
    expect(waitsForOther({ ...silent, state: "ACCEPTED", myRole: "BUYER" })).toBe(false)
  })

  it("does not promise the work of somebody who has deleted the account (ADR 0081)", () => {
    const gone = { ...order, counterpart: { deleted: true }, actions: ["CANCEL" as const] }
    const at = { autoCloseAt: "2027-01-06T12:40:00Z" }
    vi.useFakeTimers({ now: new Date("2026-12-30T12:00:00Z") })
    expect(waitingText({ ...gone, ...at, myRole: "BUYER" }, "Europe/Moscow")).toBe("Мастер удалил аккаунт и уже не ответит. Заказ закроется сам 6 января в 15:40.")
    expect(waitingText({ ...gone, state: "ACCEPTED", myRole: "BUYER" })).toBe("Мастер удалил аккаунт, написать ему больше нельзя. Заказ можно отменить.")
    expect(waitingText({ ...gone, ...at, state: "READY", myRole: "CREATOR" }, "Europe/Moscow")).toBe("Покупатель удалил аккаунт. Заказ завершится сам 6 января в 15:40.")
    expect(waitingText({ ...gone, state: "READY", myRole: "BUYER", actions: ["COMPLETE"] })).toContain("Подтвердите получение")
    expect(waitingText({ ...gone, state: "CANCELLED", actions: [] })).toBeNull()
    expect(waitsForOther({ ...gone, state: "ACCEPTED", myRole: "BUYER" })).toBe(false)
    vi.useRealTimers()
  })

  it("knows when the next news will come from the other side: only then the notifications are offered (ADR 0070)", () => {
    expect(waitsForOther({ ...order, myRole: "BUYER", actions: ["CANCEL"] })).toBe(true)
    expect(waitsForOther(order)).toBe(false)
    expect(waitsForOther({ ...order, state: "ACCEPTED", myRole: "BUYER", actions: ["CANCEL"] })).toBe(true)
    expect(waitsForOther({ ...order, state: "ACCEPTED", myRole: "CREATOR", actions: ["MARK_READY", "CANCEL"] })).toBe(false)
    expect(waitsForOther({ ...order, state: "READY", myRole: "BUYER", actions: ["COMPLETE", "CANCEL"] })).toBe(false)
    expect(waitsForOther({ ...order, state: "READY", myRole: "CREATOR", actions: ["CANCEL"] })).toBe(true)
    expect(waitsForOther({ ...order, state: "COMPLETED", actions: [] })).toBe(false)
  })

  it("lets a side start one order at a time, whatever the other side has started (ADR 0077)", () => {
    const mine = { state: "REQUESTED", initiator: "BUYER" } as const
    expect(hasStarted([], "BUYER")).toBe(false)
    expect(hasStarted([{ ...mine, state: "ACCEPTED" }, mine], "BUYER")).toBe(true)
    expect(hasStarted([mine], "CREATOR")).toBe(false)
    expect(hasStarted([{ ...mine, state: "DECLINED" }, { ...mine, state: "READY" }], "BUYER")).toBe(false)
  })

  it("leads a master who also buys to the list of each side, and names only the side that has something (ADR 0068)", () => {
    expect(waitingOrdersOf(undefined)).toEqual([])
    expect(waitingOrdersOf({ waitingForMe: 0, waitingAsBuyer: 0 })).toEqual([])
    expect(waitingOrdersOf({ waitingForMe: 1, waitingAsBuyer: 1 })).toMatchObject([{ role: "BUYER", count: 1, href: "/cabinet/orders?role=BUYER&state=ACTIVE" }])
    expect(waitingOrdersOf({ waitingForMe: 3, waitingAsBuyer: 1 })).toMatchObject([
      { role: "CREATOR", count: 2, title: "Заказы покупателей ждут ответа", href: "/cabinet/orders?role=CREATOR&state=ACTIVE" },
      { role: "BUYER", count: 1, title: "Ваши заказы ждут ответа" },
    ])
  })

  it("tells the master the stars of the buyer", () => {
    expect(buyerRatingText({})).toBe("Оценок покупателя пока нет")
    expect(buyerRatingText({ buyerRating: { average: 4.5, count: 2 } })).toBe("Оценка покупателя: 4,5 · 2 оценки")
    expect(buyerRatingText({ buyerRating: { average: 5, count: 1 } })).toBe("Оценка покупателя: 5,0 · 1 оценка")
  })
})
