import Link from "@/components/link"
import { BetaFeedbackLine } from "@/components/beta-feedback"
import { CityLink } from "@/components/city-link"

const COLUMNS = [
  {
    title: "Каталог",
    links: [
      { href: "/creators", label: "Мастера" },
      { href: "/gallery", label: "Фотогалерея" },
      { href: "/listings", label: "Услуги и товары" },
    ],
  },
  {
    title: "Аккаунт",
    links: [
      { href: "/register", label: "Регистрация" },
      { href: "/login", label: "Вход" },
    ],
  },
  {
    title: "Документы",
    links: [
      { href: "/terms", label: "Условия использования" },
      { href: "/privacy", label: "Политика конфиденциальности" },
    ],
  },
]

/**
 * The footer of the first front page: the brand with a line about EGG and the columns of links. The first one also had an address, a
 * phone, social links and a subscription form that were only drawn; only the pages that exist are here. On a phone the columns stand two
 * in a row and nothing is said twice: it used to be almost as high as the screen (ADR 0061).
 */
export function Footer({ signedIn = false }: { signedIn?: boolean }) {
  const columns = signedIn ? COLUMNS.filter((column) => column.title !== "Аккаунт") : COLUMNS
  return (
    <footer className="border-t border-border bg-card pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto max-w-7xl px-4 pt-6 pb-6 sm:pt-12 sm:pb-10">
        <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:gap-8 lg:grid-cols-5">
          <div className="max-sm:hidden lg:col-span-2">
            <Link href="/" className="inline-block">
              <span className="text-3xl font-bold text-amber-500">EGG</span>
            </Link>
            <p className="mt-4 max-w-sm text-muted-foreground">
              Маркетплейс для творческих людей. Находите мастеров, смотрите их работы и договаривайтесь напрямую — или покажите свои.
            </p>
          </div>
          {columns.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h2 className="mb-1 font-semibold sm:mb-4">{column.title}</h2>
              <ul className="sm:space-y-1">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <CityLink href={link.href} className="inline-block py-2 text-sm text-muted-foreground pointer-coarse:py-3 transition-colors hover:text-foreground">
                      {link.label}
                    </CityLink>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-5 flex items-center justify-between gap-4 border-t border-border pt-4 sm:mt-12 sm:pt-8">
          <p className="text-sm text-muted-foreground">© {new Date().getFullYear()} EGG</p>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-3">
            <BetaFeedbackLine className="touch-area cursor-pointer text-sm text-muted-foreground hover:text-foreground min-[1600px]:hidden" />
            <Link href="/terms" className="text-sm text-muted-foreground hover:text-foreground max-sm:hidden">
              Условия использования
            </Link>
            <Link href="/privacy" className="text-sm text-muted-foreground hover:text-foreground max-sm:hidden">
              Конфиденциальность
            </Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
