import { describe, expect, it } from "vitest"
import { todayText } from "@/lib/agreed-day"
import { ApiError } from "@/lib/api/errors"
import {
  type Bid,
  type Tender,
  type TenderForm,
  bidCountText,
  bidTermsOf,
  checkBid,
  checkTender,
  outcomeText,
  parseTenderListState,
  parseTenderView,
  tenderErrorText,
  tenderNotice,
  tenderTermsOf,
  titleOf,
  tendersHref,
} from "@/lib/tenders"

const TODAY = "2026-12-22"
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, " ")

const bid: Bid = {
  id: "0192f1c6-bbbb-7000-8000-00000000000b",
  priceMinor: 1_400_000,
  currency: "RUB",
  text: "Делала такой набор.",
  createdAt: "2026-12-22T12:00:00Z",
  chosen: false,
}

const tender: Tender = {
  id: "0192f1c6-aaaa-7000-8000-00000000000a",
  state: "OPEN",
  mine: false,
  buyer: { deleted: false, name: "Мария" },
  title: "Шесть тарелок",
  text: "Белые, 25 см.",
  category: { id: "0192f1c6-1111-7000-8000-000000000001", slug: "ceramics", name: "Керамика" },
  currency: "RUB",
  photos: [],
  bidCount: 0,
  createdAt: "2026-12-22T10:00:00Z",
}

const form: TenderForm = { title: " Шесть тарелок ", text: " Белые, 25 см. ", categoryId: tender.category.id, budget: "", wantedBy: "" }

describe("the lists of the board", () => {
  it("opens the board for a master and only the own requests for everybody else", () => {
    expect(parseTenderView(undefined, true)).toBe("BOARD")
    expect(parseTenderView("answered", true)).toBe("ANSWERED")
    expect(parseTenderView("nonsense", true)).toBe("BOARD")
    expect(parseTenderView("board", false)).toBe("MINE")
    expect(parseTenderListState("CLOSED")).toBe("CLOSED")
    expect(parseTenderListState("CHOSEN")).toBe("OPEN")
  })

  it("makes an address for every tab that opens the same tab", () => {
    expect(tendersHref("BOARD")).toBe("/cabinet/tenders")
    expect(tendersHref("ANSWERED")).toBe("/cabinet/tenders?view=answered")
    expect(tendersHref("MINE")).toBe("/cabinet/tenders?view=mine")
    expect(tendersHref("MINE", "CLOSED")).toBe("/cabinet/tenders?view=mine&state=CLOSED")
  })
})

describe("the words of a request", () => {
  it("counts the answers", () => {
    expect(bidCountText(0)).toBe("Откликов пока нет")
    expect(bidCountText(1)).toBe("1 отклик")
    expect(bidCountText(3)).toBe("3 отклика")
    expect(bidCountText(11)).toBe("11 откликов")
  })

  it("says what the buyer has not named", () => {
    expect(tenderTermsOf(tender)).toEqual(["Керамика", "Любой город", "Бюджет не указан"])
    const full = { ...tender, city: { id: "1", name: "Казань" } as Tender["city"], budgetMinor: 1_500_000, wantedBy: "2027-01-20" }
    expect(tenderTermsOf(full).map(plain)).toEqual(["Керамика", "Казань", "Бюджет до 15 000 ₽", "Желательно к 20 января 2027 г."])
  })

  it("has only the category left of a request that is taken down (ADR 0050)", () => {
    const gone = { ...tender, state: "REMOVED" as const, title: "", text: "" }
    expect(titleOf(gone)).toBe("Заявка снята")
    expect(titleOf(tender)).toBe(tender.title)
    expect(tenderTermsOf(gone)).toEqual(["Керамика"])
  })

  it("names the price and the date of an answer", () => {
    expect(bidTermsOf(bid).map(plain)).toEqual(["14 000 ₽"])
    expect(bidTermsOf({ ...bid, dueDate: "2027-01-20" }).map(plain)).toEqual(["14 000 ₽", "срок 20 января 2027 г."])
  })

  it("tells each side how the request ended", () => {
    expect(outcomeText(tender)).toBeNull()
    expect(plain(outcomeText({ ...tender, myBid: bid }) ?? "")).toBe("Вы откликнулись: 14 000 ₽")
    expect(outcomeText({ ...tender, state: "CHOSEN", mine: true })).toBe("Вы выбрали мастера, по заявке есть заказ.")
    expect(outcomeText({ ...tender, state: "CHOSEN", myBid: { ...bid, chosen: true } })).toBe("Покупатель выбрал вас.")
    expect(outcomeText({ ...tender, state: "CHOSEN", myBid: bid })).toBe("Покупатель выбрал другого мастера.")
    expect(outcomeText({ ...tender, state: "CLOSED", mine: true })).toBe("Вы закрыли заявку.")
    expect(outcomeText({ ...tender, state: "REMOVED" })).toBe("Администратор снял заявку.")
    expect(outcomeText({ ...tender, state: "REMOVED", mine: true, closeReason: "Реклама" })).toBe("Администратор снял заявку. Причина: Реклама")
  })

  it("rings only when there is something to choose from", () => {
    expect(tenderNotice(0)).toBeNull()
    expect(tenderNotice(2)).toBe("Есть отклики на ваши заявки: 2")
  })
})

describe("checkTender", () => {
  it("sends what is filled in, trimmed, and leaves the rest out", () => {
    expect(checkTender(form, undefined, [], TODAY)).toEqual({ input: { title: "Шесть тарелок", text: "Белые, 25 см.", categoryId: tender.category.id } })
    expect(checkTender({ ...form, budget: "15 000", wantedBy: TODAY }, "city", ["photo"], TODAY)).toEqual({
      input: {
        title: "Шесть тарелок",
        text: "Белые, 25 см.",
        categoryId: tender.category.id,
        cityId: "city",
        budgetMinor: 1_500_000,
        wantedBy: TODAY,
        photoMediaIds: ["photo"],
      },
    })
  })

  it("names every field that is wrong", () => {
    const checked = checkTender({ title: " ", text: "", categoryId: "", budget: "дорого", wantedBy: "2026-12-21" }, undefined, [], TODAY)
    expect("errors" in checked && Object.keys(checked.errors).sort()).toEqual(["budget", "categoryId", "text", "title", "wantedBy"])
  })

  it("refuses a budget that the API would refuse", () => {
    const checked = checkTender({ ...form, budget: "1000000001" }, undefined, [], TODAY)
    expect(checked).toEqual({ errors: { budget: "Слишком большая сумма." } })
  })
})

describe("checkBid", () => {
  it("needs a price and a text", () => {
    expect(checkBid({ price: "14000,50", dueDate: "", text: " Сделаю. " }, TODAY)).toEqual({ input: { priceMinor: 1_400_050, text: "Сделаю." } })
    expect(checkBid({ price: "14000", dueDate: "2027-01-20", text: "Сделаю." }, TODAY)).toEqual({
      input: { priceMinor: 1_400_000, dueDate: "2027-01-20", text: "Сделаю." },
    })
    const checked = checkBid({ price: "", dueDate: "2026-12-01", text: "" }, TODAY)
    expect("errors" in checked && Object.keys(checked.errors).sort()).toEqual(["dueDate", "price", "text"])
  })
})

describe("the rest", () => {
  it("compares the dates in UTC, as the API does", () => {
    expect(todayText(new Date("2026-12-22T22:30:00Z"))).toBe("2026-12-22")
  })

  it("explains the limits and the own request in the words of the board", () => {
    const problem = (code: string, status: number) => new ApiError(status, { code, status, title: code } as ConstructorParameters<typeof ApiError>[1])
    expect(tenderErrorText(problem("RATE_LIMITED", 429), "publish")).toContain("5 заявок")
    expect(tenderErrorText(problem("RATE_LIMITED", 429), "answer")).toContain("50 откликов")
    expect(tenderErrorText(problem("NOT_FOUND", 404), "publish")).toContain("фото больше недоступно")
    expect(tenderErrorText(problem("OWN_TARGET", 422))).toBe("Это ваша заявка.")
    expect(tenderErrorText(problem("BID_GONE", 409))).toContain("изменил или отозвал")
  })
})
