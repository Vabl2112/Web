import Link from "@/components/link"
import { ArrowRight, BadgeCheck, ImageIcon, Star, Users } from "lucide-react"
import { SearchForm } from "@/components/catalog/filters"
import { RecentlyViewed } from "@/components/catalog/recently-viewed"
import { CityFields, CityLink } from "@/components/city-link"
import { EggImage } from "@/components/egg-image"
import { ListingsRail } from "@/components/feed/feed-rails"
import { Footer } from "@/components/footer"
import { Header } from "@/components/header"
import { WhileMessaging } from "@/components/messaging/while-messaging"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { withReturnTo } from "@/lib/api/client"
import { initialsOf } from "@/lib/auth/initials"
import { type Category, type CreatorSummary, type GalleryItem, type ListingSummary, catalogHref } from "@/lib/catalog"
import { formatAverage, feedbackCountText } from "@/lib/format"
import { type FrontPageHero, type FrontPageWhy, type ShownFrontPage, shownFrontPage } from "@/lib/front-page"
import { CONTENT_TARGET } from "@/lib/content"
import type { ImageRef } from "@/lib/image-srcset"
import { SEARCH_HINT, SEARCH_PATH } from "@/lib/search"
import type { StatItem } from "@/lib/stats"
import { cn } from "@/lib/utils"

/** How many works stand in the collage of the opening block (two columns of two) and in the preview of the gallery (a row of six). */
export const COLLAGE_SIZE = 4
export const PREVIEW_SIZE = 6
/** How many works stand in the row of a phone, where the collage does not fit: the first ones of the collage. */
const STRIP_SIZE = 3
/** How many categories wrap into lines from a tablet up, before «Все категории»; a phone moves along all the given ones in one row. */
const WIDE_CHIPS = 5

const CHIP = "flex items-center rounded-full border border-border bg-background px-3 py-1.5 text-sm pointer-coarse:min-h-11 whitespace-nowrap transition-colors hover:border-foreground/30 hover:bg-muted"

/** The shape of each picture of the collage: the left column starts with a tall one, the right one with a square. */
const COLLAGE = [
  { indexes: [0, 2], shapes: ["aspect-[3/4]", "aspect-square"], className: "space-y-4" },
  { indexes: [1, 3], shapes: ["aspect-square", "aspect-[3/4]"], className: "space-y-4 pt-8" },
]

/** The pictures of the reasons to choose EGG, in their order; the texts are of the administrator (ADR 0046). */
const REASON_ICONS = [Users, ImageIcon, Star, BadgeCheck]

/** The place of a row of suggestions between the sections of the landing. */
const SUGGESTION_ROW = "mx-auto max-w-7xl px-4 py-8"

interface LandingProps {
  /** The newest works of the gallery: the collage takes the first ones, the preview of the gallery the next ones. */
  works: GalleryItem[]
  /** Three showcases, the best rated first (`sort=RATING`, weighted by ADR 0034); none leaves the block out. */
  creators: CreatorSummary[]
  /** The listings most viewed this week (ADR 0032, level 2), of the city of the address when it names one; none when the API did not answer. */
  popular?: ListingSummary[]
  /** The city of the address (`cityId` and `cityName` of the catalog), if it names one. */
  city?: { id: string; name?: string }
  /** The numbers of the platform (ADR 0024); empty when there is nothing to count or the API did not answer. */
  stats: StatItem[]
  /** The numbers are still small: they stand in one quiet line, not as the big figures of a large platform (ADR 0061). */
  modestStats?: boolean
  /** The categories of the catalog, as ways into the masters: those where somebody works; none when the API did not answer. */
  categories?: LandingCategory[]
  /** The texts and the hidden sections (ADR 0046); the texts of the web when they are not given. */
  page?: ShownFrontPage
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
                  <EggImage image={work.image} alt="" sizes="(min-width: 1280px) 300px, 25vw" className="size-full object-cover" />
                </Link>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

/** The numbers under the buttons, as on the first front page, but counted by the API: big ones, or one quiet line while they are small. */
function Stats({ items, modest }: { items: StatItem[]; modest: boolean }) {
  if (modest) {
    return (
      <dl className="mt-6 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
        {items.map((item) => (
          <div key={item.label} className="flex flex-row-reverse gap-1.5">
            <dt className="lowercase">{item.label}</dt>
            <dd className="font-medium text-foreground">{item.value}</dd>
          </div>
        ))}
      </dl>
    )
  }
  return (
    <dl className="mt-8 grid grid-cols-2 gap-6 sm:mt-12 sm:grid-cols-4 sm:gap-8 lg:gap-4 xl:gap-8">
      {items.map((item) => (
        // The number stands above its label; packed to the end, which is the top here, the numbers stay in line when a label wraps.
        <div key={item.label} className="flex flex-col-reverse justify-end">
          <dt className="text-sm text-muted-foreground">{item.label}</dt>
          <dd className="text-2xl font-bold whitespace-nowrap text-foreground sm:text-3xl lg:text-2xl xl:text-3xl">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * The categories as ways into the masters: on a phone a row of all of them that moves sideways; from a tablet up the first few in lines
 * and «Все категории», so the buttons below stay in sight.
 */
function CategoryChips({ categories }: { categories: LandingCategory[] }) {
  return (
    <nav aria-label="Категории мастеров" className="mt-3 w-full">
      <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
        {categories.map((category, at) => (
          <li key={category.id} className={cn("shrink-0", at >= WIDE_CHIPS && "sm:hidden")}>
            <CityLink href={catalogHref("/creators", { category })} className={CHIP}>
              {category.name}
            </CityLink>
          </li>
        ))}
        <li className="shrink-0">
          <CityLink href="/creators" className={cn(CHIP, "text-muted-foreground")}>
            Все категории
          </CityLink>
        </li>
      </ul>
    </nav>
  )
}

/** The works on the first screen of a phone, where the collage does not fit: a row of squares, each leading to its master. */
function WorkStrip({ works }: { works: GalleryItem[] }) {
  return (
    <ul aria-label="Новые работы" className="mt-4 grid w-full grid-cols-3 gap-2 sm:max-w-md lg:hidden">
      {works.slice(0, STRIP_SIZE).map((work) => (
        <li key={work.id}>
          <Link href={`/creators/${work.creatorId}`} aria-label={`Витрина: ${work.author.displayName}`} className="block aspect-square overflow-hidden rounded-xl bg-muted">
            <EggImage image={work.image} alt="" sizes="(min-width: 640px) 144px, 30vw" loading="eager" className="size-full object-cover" />
          </Link>
        </li>
      ))}
    </ul>
  )
}

/**
 * The opening block. On a phone the first screen holds what a buyer came for, not only words: the search, the categories and a row of works, then the two buttons; the long description, the badge and the collage wait for a wider screen.
 */
function Hero({ texts, works, stats, modestStats, categories }: { texts: FrontPageHero; works: GalleryItem[]; stats: StatItem[]; modestStats: boolean; categories: LandingCategory[] }) {
  // On the first days there is no work to show yet: the words stand in the middle instead of beside an empty half (ADR 0083).
  const bare = works.length === 0
  return (
    <section className="relative overflow-hidden border-b border-border bg-gradient-to-b from-amber-50/50 to-background py-6 sm:py-16 lg:py-24 dark:from-amber-950/20">
      <div className="mx-auto max-w-7xl px-4">
        <div className={cn("grid items-center gap-12", bare ? "lg:justify-items-center" : "lg:grid-cols-2")}>
          <div className={cn("flex min-w-0 flex-col items-start", bare && "lg:max-w-2xl lg:items-center lg:text-center")}>
            <Badge variant="secondary" className="mb-4 hidden rounded-full px-4 py-1 sm:inline-flex">
              {texts.badge}
            </Badge>
            <h1 className="max-w-full text-4xl font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl">
              {texts.title} <span className="text-amber-600 dark:text-amber-500">{texts.highlight}</span>
            </h1>
            <p className={cn("mt-3 max-w-lg text-base text-pretty text-muted-foreground sm:mt-6 sm:text-lg", bare && "lg:text-balance")}>
              {texts.description}
              {texts.details ? <span className="hidden sm:inline"> {texts.details}</span> : null}
            </p>
            <div className={cn("mt-5 flex w-full sm:mt-8", bare && "lg:justify-center")}>
              <SearchForm section={SEARCH_PATH} query={{}} placeholder={SEARCH_HINT}>
                <CityFields />
              </SearchForm>
            </div>
            {categories.length > 0 ? <CategoryChips categories={categories} /> : null}
            {works.length > 0 ? <WorkStrip works={works} /> : null}
            <div className="mt-5 flex flex-wrap gap-3 sm:mt-8 sm:gap-4">
              <Button asChild size="lg" className="gap-2 rounded-full px-5 sm:px-8">
                <CityLink href="/creators">
                  Найти мастера
                  <ArrowRight aria-hidden className="size-5" />
                </CityLink>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full px-5 sm:px-8">
                {/* After the letter the new account is in the cabinet, where a showcase starts, not on the feed of a buyer (ADR 0061). */}
                <Link href={withReturnTo("/register", "/cabinet")}>Начать продавать</Link>
              </Button>
            </div>
            {stats.length > 0 ? <Stats items={stats} modest={modestStats} /> : null}
          </div>
          {works.length > 0 ? <Collage works={works} /> : null}
        </div>
      </div>
    </section>
  )
}

function Reasons({ texts }: { texts: FrontPageWhy }) {
  return (
    <section className="border-b border-border py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4">
        <div className="text-center">
          <h2 className="text-3xl font-bold sm:text-4xl">{texts.title}</h2>
          <p className="mx-auto mt-4 max-w-2xl text-muted-foreground">{texts.description}</p>
        </div>
        <ul className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {texts.reasons.map((reason, at) => {
            const Icon = REASON_ICONS[at] ?? Star
            return (
              <li key={at} className="flex flex-col items-center text-center">
                <div className="flex size-14 items-center justify-center rounded-2xl bg-amber-500/10">
                  <Icon aria-hidden className="size-7 text-amber-500" />
                </div>
                <h3 className="mt-4 text-lg font-semibold">{reason.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{reason.description}</p>
              </li>
            )
          })}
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
        <CityLink href={href}>
          {link}
          <ArrowRight aria-hidden className="size-4" />
        </CityLink>
      </Button>
    </div>
  )
}

function SectionFoot({ href, link }: { href: string; link: string }) {
  return (
    <div className="mt-8 text-center sm:hidden">
      <Button asChild variant="outline" className="gap-2">
        <CityLink href={href}>
          {link}
          <ArrowRight aria-hidden className="size-4" />
        </CityLink>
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
            sizes="(min-width: 1280px) 400px, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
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

/** The cover of a tile is the first work of the card (ADR 0036), else a work of the master among the newest; else the avatar. */
function BestMasters({ creators, works }: { creators: CreatorSummary[]; works: GalleryItem[] }) {
  // While too few of them have feedback the row is filled with the others, so it does not call them the best (ADR 0061).
  const rated = creators.every((creator) => creator.rating !== undefined)
  return (
    <section className="border-b border-border py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4">
        <SectionHead
          title={rated ? "Лучшие мастера" : "Мастера EGG"}
          description={rated ? "Топ мастеров по отзывам клиентов" : "Посмотрите работы и договоритесь напрямую"}
          href="/creators"
          link="Все мастера"
        />
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {creators.map((creator) => (
            <MasterTile key={creator.id} creator={creator} cover={creator.previews[0]?.image ?? works.find((work) => work.creatorId === creator.id)?.image} />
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
                sizes="(min-width: 1280px) 195px, (min-width: 1024px) 16vw, (min-width: 640px) 33vw, 50vw"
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

/**
 * How an order goes, told before the registration (ADR 0065): the money is the matter of the two, the site takes none. It begins with a
 * message, so it is told only while there are messages (ADR 0083).
 */
const ORDER_STEPS = [
  { title: "Выберите мастера", text: "На витринах видны работы, цены и отзывы." },
  { title: "Договоритесь", text: "Напишите мастеру: он назовёт цену и срок, а решаете вы." },
  { title: "Заплатите мастеру напрямую", text: "EGG деньги не принимает. Как и когда платить, вы решаете с мастером." },
]

function HowItGoes() {
  return (
    <section className="border-b border-border py-12 sm:py-20">
      <div className="mx-auto max-w-7xl px-4">
        <h2 className="text-3xl font-bold sm:text-center sm:text-4xl">Как проходит заказ</h2>
        <ol className="mt-8 grid gap-6 sm:mt-12 sm:grid-cols-3 sm:gap-8">
          {ORDER_STEPS.map((step, at) => (
            <li key={step.title} className="flex gap-4 sm:flex-col sm:items-center sm:text-center">
              <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-amber-500/10 font-semibold text-amber-700 dark:text-amber-400">
                {at + 1}
              </span>
              <div>
                <h3 className="text-lg font-semibold">{step.title}</h3>
                <p className="mt-1 text-sm text-pretty text-muted-foreground sm:mt-2">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function Invitation() {
  return (
    <section className="py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4">
        <div className="rounded-3xl bg-panel px-6 py-16 text-center text-panel-foreground sm:px-12">
          <h2 className="text-3xl font-bold max-[359px]:text-2xl sm:text-4xl">Присоединяйтесь к EGG</h2>
          <p className="mx-auto mt-4 max-w-xl text-panel-foreground/70">
            Зарегистрируйтесь и откройте для себя мир творчества: находите уникальные работы, договаривайтесь с мастерами об услугах или начните
            показывать свои изделия.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <Button asChild size="lg" className="gap-2 rounded-full bg-panel-foreground px-8 text-panel hover:bg-panel-foreground/90">
              <Link href="/register">
                Создать аккаунт
                <ArrowRight aria-hidden className="size-5" />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="rounded-full border-panel-foreground/20 bg-transparent px-8 text-panel-foreground hover:bg-panel-foreground/10 hover:text-panel-foreground"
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

type LandingCategory = Pick<Category, "id" | "slug" | "name">

interface LandingSectionsProps extends LandingProps {
  /** The row of what this very browser has looked at; the preview of the administrator is without it, a guest would not see that row. */
  personal?: boolean
}

/** What stands between the header and the footer; the preview of the administrator draws it too (ADR 0046). */
export function LandingSections({
  works,
  creators,
  stats,
  modestStats = false,
  popular = [],
  city,
  categories = [],
  page = shownFrontPage(),
  personal = true,
}: LandingSectionsProps) {
  const preview = previewOf(works)
  const shown = (section: ShownFrontPage["hiddenSections"][number]) => !page.hiddenSections.includes(section)
  return (
    <>
      <Hero texts={page.hero} works={works.slice(0, COLLAGE_SIZE)} stats={shown("STATS") ? stats : []} modestStats={modestStats} categories={categories} />
      {personal ? <RecentlyViewed className={SUGGESTION_ROW} /> : null}
      {shown("WHY") ? <Reasons texts={page.why} /> : null}
      {shown("POPULAR") && popular.length > 0 ? (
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
      {shown("MASTERS") && creators.length > 0 ? <BestMasters creators={creators} works={works} /> : null}
      {shown("GALLERY") && preview.length > 0 ? <GalleryPreview works={preview} /> : null}
      <WhileMessaging>
        <HowItGoes />
      </WhileMessaging>
      {shown("INVITATION") ? <Invitation /> : null}
    </>
  )
}

/**
 * The front page for a guest, as the first front page had it: the opening block with the collage, why EGG, the best masters, the
 * gallery, the invitation to join and the footer. Every picture, master and number is real; a section with nothing to show is left out,
 * and so is one that the administrator has hidden.
 */
export function Landing(props: LandingProps) {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main {...CONTENT_TARGET} className="outline-none">
        <LandingSections {...props} />
      </main>
      <Footer />
    </div>
  )
}
