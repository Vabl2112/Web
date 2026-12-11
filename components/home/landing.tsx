import Link from "next/link"
import { ArrowRight, BadgeCheck, ImageIcon, Star, Users } from "lucide-react"
import { RecentlyViewed } from "@/components/catalog/recently-viewed"
import { EggImage } from "@/components/egg-image"
import { ListingsRail } from "@/components/feed/feed-rails"
import { Footer } from "@/components/footer"
import { Header } from "@/components/header"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { initialsOf } from "@/lib/auth/initials"
import { type CreatorSummary, type GalleryItem, type ListingSummary, catalogHref } from "@/lib/catalog"
import { formatAverage, feedbackCountText } from "@/lib/format"
import type { ImageRef } from "@/lib/image-srcset"
import type { StatItem } from "@/lib/stats"
import { cn } from "@/lib/utils"

/** How many works stand in the collage of the opening block (two columns of two) and in the preview of the gallery (a row of six). */
export const COLLAGE_SIZE = 4
export const PREVIEW_SIZE = 6

/** The shape of each picture of the collage: the left column starts with a tall one, the right one with a square. */
const COLLAGE = [
  { indexes: [0, 2], shapes: ["aspect-[3/4]", "aspect-square"], className: "space-y-4" },
  { indexes: [1, 3], shapes: ["aspect-square", "aspect-[3/4]"], className: "space-y-4 pt-8" },
]

/** What the first front page said about EGG; the claims that were not true of the platform (safe deals, thousands of works) are reworded. */
const FEATURES = [
  { icon: Users, title: "Талантливые мастера", description: "Художники, ремесленники и мастера со всей страны в одном месте" },
  { icon: ImageIcon, title: "Уникальные работы", description: "Работы ручной работы: от картин до мебели и украшений" },
  { icon: Star, title: "Честные отзывы", description: "Отзыв может оставить только тот, кто уже переписывался с мастером" },
  { icon: BadgeCheck, title: "Проверенные мастера", description: "Витрины проходят модерацию, а отметку «Проверен» ставит команда EGG" },
]

/** The place of a row of suggestions between the sections of the landing. */
const SUGGESTION_ROW = "mx-auto max-w-6xl px-4 py-8"

interface LandingProps {
  /** The newest works of the gallery: the collage takes the first ones, the preview of the gallery the next ones. */
  works: GalleryItem[]
  /** The best rated showcases (`sort=RATING`, weighted by ADR 0034), only those with feedback; none leaves the block out. */
  creators: CreatorSummary[]
  /** The first work of each of [creators] by the id of the showcase, the cover of its tile; a showcase without one has its avatar. */
  covers?: Record<string, ImageRef>
  /** The listings most viewed this week (ADR 0032, level 2), of the city of the address when it names one; none when the API did not answer. */
  popular?: ListingSummary[]
  /** The city of the address (`cityId` and `cityName` of the catalog), if it names one. */
  city?: { id: string; name?: string }
  /** The numbers of the platform (ADR 0024); empty when there is nothing to count or the API did not answer. */
  stats: StatItem[]
}

function Collage({ works }: { works: GalleryItem[] }) {
  return (
    <div className="relative hidden lg:block">
      <div className="grid grid-cols-2 gap-4">
        {COLLAGE.map((column, n) => (
          <div key={n} className={column.className}>
            {column.indexes.map((index, row) => {
              const work = works[index]
              if (work === undefined) return null
              return (
                <Link
                  key={work.id}
                  href={`/creators/${work.creatorId}`}
                  aria-label={`Витрина: ${work.author.displayName}`}
                  className={cn("relative block overflow-hidden rounded-2xl bg-muted", column.shapes[row])}
                >
                  <EggImage image={work.image} alt="" sizes="(min-width: 1280px) 300px, 25vw" loading="eager" className="size-full object-cover" />
                </Link>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

/** The big numbers under the buttons, as on the first front page, but counted by the API. */
function Stats({ items }: { items: StatItem[] }) {
  return (
    <dl className="mt-12 grid grid-cols-2 gap-8 sm:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="flex flex-col-reverse">
          <dt className="text-sm text-muted-foreground">{item.label}</dt>
          <dd className="text-2xl font-bold text-foreground sm:text-3xl">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

function Hero({ works, stats }: { works: GalleryItem[]; stats: StatItem[] }) {
  return (
    <section className="relative overflow-hidden border-b border-border bg-gradient-to-b from-amber-50/50 to-background py-16 sm:py-24 dark:from-amber-950/20">
      <div className="mx-auto max-w-7xl px-4">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div className="flex flex-col items-start">
            <Badge variant="secondary" className="mb-4 rounded-full px-4 py-1">
              Платформа для творческих людей
            </Badge>
            <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl">
              Найди своего <span className="text-amber-500">мастера</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg text-pretty text-muted-foreground">
              EGG — маркетплейс, где творческие люди продают свои работы, услуги и товары ручной работы. Художники, керамисты, ювелиры, фотографы
              и другие мастера — все в одном месте.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Button asChild size="lg" className="gap-2 rounded-full px-8">
                <Link href="/creators">
                  Найти мастера
                  <ArrowRight aria-hidden className="size-5" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full px-8">
                <Link href="/register">Начать продавать</Link>
              </Button>
            </div>
            {stats.length > 0 ? <Stats items={stats} /> : null}
          </div>
          {works.length > 0 ? <Collage works={works} /> : null}
        </div>
      </div>
    </section>
  )
}

function Features() {
  return (
    <section className="border-b border-border py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4">
        <div className="text-center">
          <h2 className="text-3xl font-bold sm:text-4xl">Почему выбирают EGG</h2>
          <p className="mx-auto mt-4 max-w-2xl text-muted-foreground">Платформа, которая объединяет творческих людей и ценителей ручной работы</p>
        </div>
        <ul className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feature) => (
            <li key={feature.title} className="flex flex-col items-center text-center">
              <div className="flex size-14 items-center justify-center rounded-2xl bg-amber-500/10">
                <feature.icon aria-hidden className="size-7 text-amber-500" />
              </div>
              <h3 className="mt-4 text-lg font-semibold">{feature.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{feature.description}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/** The section heading with the button to the whole list (under the cards on a phone). */
function SectionHead({ title, description, href, link }: { title: string; description: string; href: string; link: string }) {
  return (
    <div className="flex items-end justify-between">
      <div>
        <h2 className="text-3xl font-bold sm:text-4xl">{title}</h2>
        <p className="mt-2 text-muted-foreground">{description}</p>
      </div>
      <Button asChild variant="outline" className="hidden gap-2 sm:flex">
        <Link href={href}>
          {link}
          <ArrowRight aria-hidden className="size-4" />
        </Link>
      </Button>
    </div>
  )
}

function SectionFoot({ href, link }: { href: string; link: string }) {
  return (
    <div className="mt-8 text-center sm:hidden">
      <Button asChild variant="outline" className="gap-2">
        <Link href={href}>
          {link}
          <ArrowRight aria-hidden className="size-4" />
        </Link>
      </Button>
    </div>
  )
}

function MasterTile({ creator, cover }: { creator: CreatorSummary; cover?: ImageRef }) {
  const picture = cover ?? creator.avatar
  return (
    <Link
      href={`/creators/${creator.id}`}
      className="group relative overflow-hidden rounded-2xl border border-border bg-card transition-shadow hover:shadow-lg"
    >
      <div className="relative aspect-[4/5] overflow-hidden bg-muted">
        {picture ? (
          <EggImage
            image={picture}
            alt=""
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <span aria-hidden className="flex size-full items-start justify-center pt-16 text-7xl font-semibold text-muted-foreground/40">
            {initialsOf(creator.displayName)}
          </span>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-6">
          <div className="flex items-center gap-3">
            <Avatar className="size-12 ring-2 ring-white">
              {creator.avatar ? (
                <EggImage image={creator.avatar} alt="" sizes="48px" className="size-full object-cover" />
              ) : (
                <AvatarFallback>{initialsOf(creator.displayName)}</AvatarFallback>
              )}
            </Avatar>
            <div className="min-w-0">
              <p className="truncate font-semibold text-white">{creator.displayName}</p>
              <p className="truncate text-sm text-white/70">{creator.category.name}</p>
            </div>
          </div>
          {creator.rating ? (
            <div className="mt-4 flex items-center gap-4">
              <div className="flex items-center gap-1">
                <Star aria-hidden className="size-4 fill-amber-400 text-amber-400" />
                <span className="font-medium text-white">{formatAverage(creator.rating.average)}</span>
              </div>
              <span className="text-sm text-white/70">{feedbackCountText(creator.rating.count)}</span>
            </div>
          ) : null}
        </div>
      </div>
    </Link>
  )
}

function BestMasters({ creators, covers, works }: { creators: CreatorSummary[]; covers: Record<string, ImageRef>; works: GalleryItem[] }) {
  return (
    <section className="border-b border-border py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4">
        <SectionHead title="Лучшие мастера" description="Топ мастеров по отзывам клиентов" href="/creators" link="Все мастера" />
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {creators.map((creator) => (
            <MasterTile key={creator.id} creator={creator} cover={covers[creator.id] ?? works.find((work) => work.creatorId === creator.id)?.image} />
          ))}
        </div>
        <SectionFoot href="/creators" link="Все мастера" />
      </div>
    </section>
  )
}

function GalleryPreview({ works }: { works: GalleryItem[] }) {
  return (
    <section className="border-b border-border py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4">
        <SectionHead title="Галерея работ" description="Вдохновляйтесь работами наших мастеров" href="/gallery" link="Вся галерея" />
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {works.map((work) => (
            <Link
              key={work.id}
              href={`/creators/${work.creatorId}`}
              aria-label={`Работа: ${work.author.displayName}`}
              className="group relative aspect-square overflow-hidden rounded-xl bg-muted"
            >
              <EggImage
                image={work.image}
                alt=""
                sizes="(min-width: 1024px) 16vw, (min-width: 640px) 33vw, 50vw"
                className="size-full object-cover transition-transform duration-300 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-black/0 transition-colors group-hover:bg-black/20" />
            </Link>
          ))}
        </div>
        <SectionFoot href="/gallery" link="Вся галерея" />
      </div>
    </section>
  )
}

function Invitation() {
  return (
    <section className="py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4">
        <div className="rounded-3xl bg-foreground px-6 py-16 text-center text-background sm:px-12">
          <h2 className="text-3xl font-bold sm:text-4xl">Присоединяйтесь к EGG</h2>
          <p className="mx-auto mt-4 max-w-xl text-background/70">
            Зарегистрируйтесь и откройте для себя мир творчества: находите уникальные работы, договаривайтесь с мастерами об услугах или начните
            показывать свои изделия.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <Button asChild size="lg" variant="secondary" className="gap-2 rounded-full px-8">
              <Link href="/register">
                Создать аккаунт
                <ArrowRight aria-hidden className="size-5" />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="rounded-full border-background/20 bg-transparent px-8 text-background hover:bg-background/10 hover:text-background"
            >
              <Link href="/login">Уже есть аккаунт</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}

/** The works of the preview of the gallery: the ones after the collage, or the first ones while there are too few for both. */
export function previewOf(works: GalleryItem[]): GalleryItem[] {
  const after = works.slice(COLLAGE_SIZE, COLLAGE_SIZE + PREVIEW_SIZE)
  return after.length === PREVIEW_SIZE ? after : works.slice(0, PREVIEW_SIZE)
}

/**
 * The front page for a guest, as the first front page had it: the opening block with the collage, why EGG, the best masters, the
 * gallery, the invitation to join and the footer. Every picture, master and number is real; a section with nothing to show is left out.
 */
export function Landing({ works, creators, covers = {}, stats, popular = [], city }: LandingProps) {
  const preview = previewOf(works)
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main>
        <Hero works={works.slice(0, COLLAGE_SIZE)} stats={stats} />
        <RecentlyViewed className={SUGGESTION_ROW} />
        <Features />
        {popular.length > 0 ? (
          <div className={SUGGESTION_ROW}>
            <ListingsRail
              listings={popular}
              head={{
                title: city?.name ? `Популярное за неделю · ${city.name}` : "Популярное за неделю",
                href: catalogHref("/listings", { cityId: city?.id, cityName: city?.name }),
                more: "Смотреть все",
              }}
            />
          </div>
        ) : null}
        {creators.length > 0 ? <BestMasters creators={creators} covers={covers} works={works} /> : null}
        {preview.length > 0 ? <GalleryPreview works={preview} /> : null}
        <Invitation />
      </main>
      <Footer />
    </div>
  )
}
