import Link from "@/components/link"
import { ArrowRight } from "lucide-react"
import { CityLink } from "@/components/city-link"
import { Footer } from "@/components/footer"
import { Header } from "@/components/header"
import { Button } from "@/components/ui/button"
import { CONTENT_TARGET } from "@/lib/content"

/** The sections a lost visitor is offered, the same as the menu of the header. */
const SECTIONS = [
  { href: "/creators", label: "Мастера" },
  { href: "/listings", label: "Услуги и товары" },
  { href: "/gallery", label: "Фотогалерея" },
]

/**
 * The page of an address that leads nowhere, in the look of the front page: the header and the footer of the site, a large "404"
 * and the way on. A showcase or a listing that was withdrawn also ends here, so the text names that case too.
 */
export function NotFoundScreen({ signedIn }: { signedIn: boolean }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main {...CONTENT_TARGET} className="flex flex-1 scroll-mt-16 items-center bg-gradient-to-b outline-none from-amber-50/50 to-background dark:from-amber-950/20">
        <div className="mx-auto flex max-w-2xl flex-col items-center px-4 py-16 text-center sm:py-24">
          <p aria-hidden className="text-7xl font-bold tracking-tight text-amber-600 sm:text-8xl dark:text-amber-500">
            404
          </p>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-balance sm:text-4xl">Страница не найдена</h1>
          <p className="mt-4 max-w-lg text-pretty text-muted-foreground">
            Такой страницы нет или она больше не опубликована: мастер мог снять витрину или позицию с продажи. Загляните в разделы сайта.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" className="gap-2 rounded-full px-8">
              <Link href="/">
                На главную
                <ArrowRight aria-hidden className="size-5" />
              </Link>
            </Button>
            {SECTIONS.map((section) => (
              <Button key={section.href} asChild size="lg" variant="outline" className="rounded-full px-8">
                <CityLink href={section.href}>{section.label}</CityLink>
              </Button>
            ))}
          </div>
        </div>
      </main>
      <Footer signedIn={signedIn} />
    </div>
  )
}
