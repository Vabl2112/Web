import { describe, expect, it } from "vitest"
import { accountLinks } from "@/components/header"
import { type CabinetGroup, cabinetGroupsOf } from "./cabinet-nav"

const labels = (items: { label: string }[]) => items.map((item) => item.label)
const outline = (groups: CabinetGroup[]) =>
  groups.map((group) => ({ title: group.title, items: labels(group.items), messages: group.messages ?? false }))

describe("cabinetGroupsOf", () => {
  it("gives a buyer the messages, the account and the way to become a master, and none of the sections of a showcase", () => {
    const groups = cabinetGroupsOf(true, false)

    expect(outline(groups)).toEqual([
      { title: undefined, items: [], messages: true },
      { title: "Аккаунт", items: ["Подписки", "Настройки"], messages: false },
      { title: undefined, items: ["Стать мастером"], messages: false },
    ])
    expect(groups[2]?.items[0]).toMatchObject({ href: "/cabinet", exact: true })
  })

  it("gives a master the showcase in a group of its own, its overview first, and also the account", () => {
    const groups = cabinetGroupsOf(true, true)

    expect(outline(groups)).toEqual([
      { title: undefined, items: [], messages: true },
      { title: "Витрина", items: ["Обзор", "Профиль", "Позиции", "Портфолио", "Посты", "Калькулятор", "Статистика"], messages: false },
      { title: "Аккаунт", items: ["Подписки", "Настройки"], messages: false },
    ])
    expect(groups[1]?.items[0]).toMatchObject({ href: "/cabinet", exact: true })
  })

  it("gives a master whose showcase has never been out only what is filled before the review (ADR 0041)", () => {
    expect(outline(cabinetGroupsOf(true, true, false, false))[1]).toEqual({
      title: "Витрина",
      items: ["Обзор", "Профиль", "Позиции", "Портфолио"],
      messages: false,
    })
  })

  it("puts the orders first, before the messages, while they are on", () => {
    expect(labels(cabinetGroupsOf(true, false, true)[0]?.items ?? [])).toEqual(["Заказы"])
    expect(labels(cabinetGroupsOf(true, true, true)[0]?.items ?? [])).toEqual(["Заказы"])
    expect(labels(cabinetGroupsOf(true, false, true, true, true)[0]?.items ?? [])).toEqual(["Заказы", "Биржа"])
  })

  it("shows no sections until the account is read", () => {
    expect(cabinetGroupsOf(false, false)).toEqual([])
  })
})

describe("accountLinks", () => {
  it("leads a buyer to the subscriptions, the messages, the settings and the way to become a master", () => {
    expect(accountLinks(false, false, true)).toEqual([
      { href: "/cabinet/subscriptions", label: "Подписки" },
      { label: "Сообщения" },
      { href: "/cabinet/account", label: "Настройки" },
      { href: "/cabinet", label: "Стать мастером" },
    ])
  })

  it("adds the orders while they are on", () => {
    expect(labels(accountLinks(false, true, false, true))).toEqual(["Кабинет", "Заказы", "Настройки"])
    expect(labels(accountLinks(false, true, false, true, true))).toEqual(["Кабинет", "Заказы", "Биржа", "Настройки"])
  })

  it("leads a master to the cabinet and an administrator also to the administration", () => {
    expect(labels(accountLinks(true, true, false))).toEqual(["Кабинет", "Настройки", "Модерация", "Метрики"])
  })
})
