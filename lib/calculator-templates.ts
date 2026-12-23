import type { components } from "@/lib/api/schema"
import type { Calculator, CalculatorParameter } from "@/lib/calculator"

type Category = components["schemas"]["Category"]
type CategoryRef = components["schemas"]["CategoryRef"]
type Rate = NonNullable<Calculator["rates"]>[number]

/**
 * A calculator to start from (ADR 0048). The number of an option is always a factor: 1 leaves the price as it is, 1.5 makes it half as big
 * again, 0 takes an extra off. Every sum of money is a rate, so a master changes the prices without reading the formula. The sums here are
 * examples, not prices of the market.
 */
export interface CalculatorTemplate {
  /** The slug of the category it is for; `null` for the one that fits any work. Its name comes from the list of categories. */
  slug: string | null
  /** What it asks about, in a few words. */
  about: string
  calculator: Calculator
}

const slider = (id: string, label: string, [min, max, step]: [number, number, number], defaultValue: number, unit?: string): CalculatorParameter => ({
  id,
  label,
  kind: "SLIDER",
  min,
  max,
  step,
  defaultValue,
  ...(unit ? { unit } : {}),
})

const choice = (id: string, label: string, options: [string, number][]): CalculatorParameter => ({
  id,
  label,
  kind: "CHOICE",
  options: options.map(([text, value]) => ({ label: text, value })),
  defaultOption: 0,
})

const rate = (id: string, label: string, value: number): Rate => ({ id, label, value })

const calculator = (formula: string, rates: Rate[], parameters: CalculatorParameter[]): Calculator => ({
  title: "Рассчитайте стоимость",
  currency: "RUB",
  formula,
  parameters,
  rates,
})

export const GENERAL: CalculatorTemplate = {
  slug: null,
  about: "Количество и сложность",
  calculator: calculator(
    "max(least, amount * unit) * level",
    [rate("unit", "Цена за единицу", 500), rate("least", "Самый маленький заказ", 1000)],
    [
      slider("amount", "Количество", [1, 10, 1], 1),
      choice("level", "Сложность", [
        ["Простая", 1],
        ["Средняя", 1.5],
        ["Сложная", 2],
      ]),
    ],
  ),
}

export const TEMPLATES: CalculatorTemplate[] = [
  {
    slug: "tattoo",
    about: "Размер, проработка и место",
    calculator: calculator(
      "max(least, size * per_cm * detail * place)",
      [rate("per_cm", "Цена за сантиметр", 500), rate("least", "Не дешевле", 3000)],
      [
        slider("size", "Размер", [3, 30, 1], 10, "см"),
        choice("detail", "Проработка", [
          ["Контур", 1],
          ["Тени", 1.5],
          ["Цвет", 2],
        ]),
        choice("place", "Место нанесения", [
          ["Предплечье", 1],
          ["Плечо", 1],
          ["Нога", 1],
          ["Запястье", 1.1],
          ["Спина", 1.1],
          ["Грудь", 1.2],
          ["Шея", 1.3],
          ["Рёбра", 1.3],
        ]),
      ],
    ),
  },
  {
    slug: "art",
    about: "Формат, проработка и персонажи",
    calculator: calculator(
      "base * format * detail + person * people",
      [rate("base", "Работа до A4", 4000), rate("person", "За каждого персонажа", 1500)],
      [
        choice("format", "Формат", [
          ["До A4", 1],
          ["A3", 1.7],
          ["A2", 2.5],
          ["Больше A2", 4],
        ]),
        choice("detail", "Проработка", [
          ["Скетч", 1],
          ["В цвете", 1.6],
          ["Детальная", 2.5],
        ]),
        slider("people", "Сколько персонажей", [0, 6, 1], 1),
      ],
    ),
  },
  {
    slug: "leather",
    about: "Изделие, кожа и тиснение",
    calculator: calculator(
      "amount * (base * item * hide + stamp * mark)",
      [rate("base", "Самое простое изделие", 2500), rate("stamp", "Тиснение", 800)],
      [
        choice("item", "Что сделать", [
          ["Картхолдер", 1],
          ["Ремень", 1.4],
          ["Кошелёк", 2],
          ["Сумка", 6],
          ["Рюкзак", 9],
        ]),
        choice("hide", "Кожа", [
          ["Обычная", 1],
          ["Премиальная", 1.4],
          ["Экзотическая", 2.5],
        ]),
        choice("mark", "Тиснение", [
          ["Не нужно", 0],
          ["Инициалы", 1],
          ["Рисунок", 2.5],
        ]),
        slider("amount", "Количество", [1, 10, 1], 1),
      ],
    ),
  },
  {
    slug: "piercing",
    about: "Проколы, место и украшение",
    calculator: calculator(
      "amount * (puncture * place + piece * metal)",
      [rate("puncture", "Один прокол", 2000), rate("piece", "Простое украшение", 1000)],
      [
        choice("place", "Где прокол", [
          ["Мочка уха", 1],
          ["Хрящ уха", 1.3],
          ["Нос", 1.3],
          ["Губа или бровь", 1.4],
          ["Пупок", 1.5],
        ]),
        choice("metal", "Украшение", [
          ["Есть своё", 0],
          ["Титан", 1],
          ["Золото", 6],
        ]),
        slider("amount", "Сколько проколов", [1, 6, 1], 1),
      ],
    ),
  },
  {
    slug: "permanent",
    about: "Зона, вид работы и коррекция",
    calculator: calculator(
      "base * zone * kind + touch_up * again",
      [rate("base", "Первая процедура", 7000), rate("touch_up", "Коррекция", 2500)],
      [
        choice("zone", "Зона", [
          ["Брови", 1],
          ["Губы", 1],
          ["Веки", 0.8],
        ]),
        choice("kind", "Что нужно", [
          ["Делаю впервые", 1],
          ["Обновить", 0.6],
          ["Перекрыть старый", 1.3],
        ]),
        choice("again", "Коррекция через месяц", [
          ["Не нужна", 0],
          ["Нужна", 1],
        ]),
      ],
    ),
  },
  {
    slug: "ceramics",
    about: "Изделие, количество и декор",
    calculator: calculator(
      "max(least, amount * base * item * decor)",
      [rate("base", "Простая кружка", 1800), rate("least", "Самый маленький заказ", 2500)],
      [
        choice("item", "Что сделать", [
          ["Кружка", 1],
          ["Тарелка", 1.2],
          ["Миска", 1.3],
          ["Ваза", 2.2],
          ["Чайник", 3.5],
        ]),
        choice("decor", "Декор", [
          ["Одна глазурь", 1],
          ["Роспись", 1.5],
          ["Лепка", 1.8],
        ]),
        slider("amount", "Количество", [1, 20, 1], 2),
      ],
    ),
  },
  {
    slug: "jewelry",
    about: "Изделие, материал и вставка",
    calculator: calculator(
      "work * item * metal + stone * inset",
      [rate("work", "Простое кольцо из серебра", 5000), rate("stone", "Вставка с поделочным камнем", 2000)],
      [
        choice("item", "Что сделать", [
          ["Кольцо", 1],
          ["Подвеска", 1.1],
          ["Серьги", 1.4],
          ["Браслет", 1.8],
        ]),
        choice("metal", "Материал", [
          ["Серебро", 1],
          ["Латунь", 0.7],
          ["Золото", 5],
        ]),
        choice("inset", "Вставка", [
          ["Без вставки", 0],
          ["Поделочный камень", 1],
          ["Драгоценный камень", 8],
        ]),
      ],
    ),
  },
  {
    slug: "textile",
    about: "Вещь, материал и размер",
    calculator: calculator(
      "base * item * yarn * size + rush * hurry",
      [rate("base", "Самая простая вещь", 2500), rate("rush", "Доплата за срочность", 1500)],
      [
        choice("item", "Что сделать", [
          ["Шапка", 1],
          ["Шарф", 1.3],
          ["Юбка", 2.5],
          ["Свитер", 4],
          ["Платье", 5],
        ]),
        choice("yarn", "Материал", [
          ["Хлопок", 1],
          ["Шерсть", 1.4],
          ["Кашемир", 2.5],
        ]),
        choice("size", "Размер", [
          ["До 46", 1],
          ["48–52", 1.2],
          ["54 и больше", 1.4],
        ]),
        choice("hurry", "Срок", [
          ["Обычный", 0],
          ["Срочно", 1],
        ]),
      ],
    ),
  },
  {
    slug: "wood",
    about: "Размеры, порода и покрытие",
    calculator: calculator(
      "max(least, length * width / 10000 * meter * timber * finish)",
      [rate("meter", "Квадратный метр из сосны", 15000), rate("least", "Не дешевле", 5000)],
      [
        slider("length", "Длина", [20, 300, 10], 120, "см"),
        slider("width", "Ширина", [20, 150, 5], 60, "см"),
        choice("timber", "Порода", [
          ["Сосна", 1],
          ["Берёза", 1.2],
          ["Ясень", 1.8],
          ["Дуб", 2.2],
          ["Орех", 3],
        ]),
        choice("finish", "Покрытие", [
          ["Масло", 1],
          ["Лак", 1.1],
          ["Эпоксидная смола", 1.8],
        ]),
      ],
    ),
  },
  {
    slug: "photo",
    about: "Часы, вид съёмки и выезд",
    calculator: calculator(
      "hours * hour * kind + trip * place + photo * photos",
      [rate("hour", "Час съёмки", 4000), rate("trip", "Выезд по городу", 1500), rate("photo", "Дополнительное фото в обработке", 200)],
      [
        slider("hours", "Сколько часов", [1, 12, 1], 1, "ч"),
        choice("kind", "Что снимаем", [
          ["Портрет", 1],
          ["Предметы", 1.2],
          ["Мероприятие", 1.3],
          ["Свадьба", 1.8],
        ]),
        choice("place", "Где снимаем", [
          ["В студии", 0],
          ["В городе", 1],
          ["За городом", 2.5],
        ]),
        slider("photos", "Дополнительные фото в обработке", [0, 50, 5], 0),
      ],
    ),
  },
  {
    slug: "design",
    about: "Что нарисовать, варианты и срок",
    calculator: calculator(
      "(base * item + draft * (drafts - 1)) * speed",
      [rate("base", "Открытка или пост", 3000), rate("draft", "Каждый следующий вариант", 1500)],
      [
        choice("item", "Что нарисовать", [
          ["Открытка или пост", 1],
          ["Афиша", 2],
          ["Упаковка", 5],
          ["Логотип", 6],
          ["Фирменный стиль", 15],
        ]),
        slider("drafts", "Сколько вариантов показать", [1, 5, 1], 1),
        choice("speed", "Срок", [
          ["Обычный", 1],
          ["Срочно", 1.5],
        ]),
      ],
    ),
  },
]

export interface OfferedTemplate {
  key: string
  name: string
  about: string
  /** It is for the category of the showcase. */
  own: boolean
  calculator: Calculator
}

/**
 * The templates in the order a master sees them: the one of the own category, the general one, then the rest in the order of the
 * categories. The names are those of the list of categories; a hidden category (ADR 0044) has no place here unless it is the own one.
 */
export function offeredTemplates(categories: Pick<Category, "slug" | "name">[], own: Pick<CategoryRef, "slug" | "name"> | undefined): OfferedTemplate[] {
  const named = new Map([...categories, ...(own ? [own] : [])].map(({ slug, name }) => [slug, name]))
  const offered = [...named].flatMap(([slug, name]) => {
    const template = TEMPLATES.find((candidate) => candidate.slug === slug)
    return template ? [{ key: slug, name, about: template.about, own: slug === own?.slug, calculator: template.calculator }] : []
  })
  const general: OfferedTemplate = { key: "any", name: "Любая работа", about: GENERAL.about, own: false, calculator: GENERAL.calculator }
  return [...offered.filter((template) => template.own), general, ...offered.filter((template) => !template.own)]
}
