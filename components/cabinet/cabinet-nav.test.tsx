import { describe, expect, it } from "vitest"
import { accountLinks } from "@/components/header"
import { cabinetSectionsOf } from "./cabinet-nav"

const labels = (items: { label: string }[]) => items.map((item) => item.label)

describe("cabinetSectionsOf", () => {
  it("gives a buyer the subscriptions, the settings and the way to become a master, and none of the sections of a showcase", () => {
    const { items, tail } = cabinetSectionsOf(true, false)

    expect(labels(items)).toEqual(["Подписки"])
    expect(labels(tail)).toEqual(["Настройки", "Стать мастером"])
    expect(tail.find((item) => item.label === "Стать мастером")).toMatchObject({ href: "/cabinet", exact: true })
  })

  it("gives a master the sections of the showcase and also the subscriptions and the settings", () => {
    const { items, tail } = cabinetSectionsOf(true, true)

    expect(labels(items)).toEqual(["Витрина", "Профиль", "Позиции", "Портфолио", "Посты", "Калькулятор", "Статистика", "Подписки"])
    expect(labels(tail)).toEqual(["Настройки"])
  })

  it("puts the orders first while they are on", () => {
    expect(labels(cabinetSectionsOf(true, false, true).items)).toEqual(["Заказы", "Подписки"])
    expect(labels(cabinetSectionsOf(true, true, true).items)[0]).toBe("Заказы")
  })

  it("shows no sections until the account is read", () => {
    expect(cabinetSectionsOf(false, false)).toEqual({ items: [], tail: [] })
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
  })

  it("leads a master to the cabinet and an administrator also to the administration", () => {
    expect(labels(accountLinks(true, true, false))).toEqual(["Кабинет", "Настройки", "Модерация", "Метрики"])
  })
})
