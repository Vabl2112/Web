import { describe, expect, it } from "vitest"
import { noListingsText, noMastersText } from "./search"

const CITY = { cityId: "0192f1c6-2222-7000-8000-000000000002", cityName: "Казань" }
const CATEGORY = { category: { id: "0192f1c6-1111-7000-8000-000000000001", slug: "ceramics" } }

describe("the words of an empty list", () => {
  it("names the search, the city and the category that were asked for", () => {
    expect(noMastersText({ q: "чайник" })).toBe("По запросу «чайник» мастеров не нашлось.")
    expect(noMastersText({ q: "чайник", ...CITY })).toBe("По запросу «чайник» в городе Казань мастеров не нашлось.")
    expect(noMastersText({ ...CITY, ...CATEGORY })).toBe("В городе Казань в этой категории пока нет мастеров.")
    expect(noMastersText(CATEGORY)).toBe("В этой категории пока нет мастеров.")
    expect(noMastersText({})).toBe("Мастеров пока нет.")
  })

  it("does the same for the services and goods, the other filters together", () => {
    expect(noListingsText({ q: "ваза", ...CATEGORY })).toBe("По запросу «ваза» в этой категории ничего не нашлось.")
    expect(noListingsText({ ...CITY, priceMax: 100 })).toBe("В городе Казань с такими фильтрами ничего нет.")
    expect(noListingsText({ inStock: true })).toBe("С такими фильтрами ничего нет.")
    expect(noListingsText(CITY)).toBe("В городе Казань пока нет услуг и товаров.")
    expect(noListingsText({ cityId: CITY.cityId })).toBe("В городе из фильтра пока нет услуг и товаров.")
    expect(noListingsText({ options: [] })).toBe("Услуг и товаров пока нет.")
  })
})
