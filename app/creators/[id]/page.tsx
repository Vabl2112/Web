import { cache } from "react"
import type { Metadata } from "next"
import { Calculator } from "lucide-react"
import { CalculatorView } from "@/components/catalog/calculator-card"
import { CreatorProfileHeader } from "@/components/catalog/creator-profile-header"
import { ComplaintButton } from "@/components/complaint-button"
import { JsonLd } from "@/components/json-ld"
import { FeedbackTab } from "@/components/catalog/feedback-tab"
import { PortfolioList } from "@/components/catalog/gallery-list"
import { ListingList } from "@/components/catalog/listing-list"
import { PostList } from "@/components/catalog/post-list"
import { ShowcaseTabs, type ShowcaseTab } from "@/components/catalog/showcase-tabs"
import { SubscribeButton } from "@/components/catalog/subscribe-button"
import { CreatorsRail } from "@/components/feed/feed-rails"
import { WriteButton } from "@/components/messaging/write-button"
import { SiteFrame } from "@/components/site-frame"
import { ViewBeacon } from "@/components/views/view-tracker"
import { ShareButton } from "@/components/share-button"
import { Button } from "@/components/ui/button"
import { unwrap } from "@/lib/api/answers"
import { loadOrNotFound, serverApi } from "@/lib/api/server"
import { type CreatorProfile, catalogHref, linkedCategory } from "@/lib/catalog"
import { largestSrcOf } from "@/lib/image-srcset"
import { breadcrumbLd, creatorLd } from "@/lib/json-ld"
import { SECTION_NAMES, pageMetadata, snippetOf } from "@/lib/seo"
import { siteOrigin } from "@/lib/site"

type Props = { params: Promise<{ id: string }> }

// One read of the showcase serves both the title of the page and its body.
const loadCreator = cache((id: string) => loadOrNotFound(serverApi.GET("/v1/creators/{id}", { params: { path: { id } } })))

/** What the master makes and where: «Анна Керамика: керамика и стекло, Казань». The words about oneself go under it, or a plain phrase. */
function aboutOf(creator: CreatorProfile): string {
  const place = [creator.category.name, creator.city?.name ?? (creator.nationwide ? "работает по всей стране" : undefined)].filter(Boolean).join(", ")
  return snippetOf(`${place}. ${creator.bio || `${creator.displayName}: работы, цены и отзывы на витрине. Пишите мастеру напрямую.`}`)
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const creator = await loadCreator((await params).id)
  return pageMetadata({
    title: `${creator.displayName}: ${creator.category.name}`,
    description: aboutOf(creator),
    path: `/creators/${creator.id}`,
    image: creator.avatar ? largestSrcOf(creator.avatar) : undefined,
    type: "profile",
  })
}

export default async function CreatorPage({ params }: Props) {
  const { id } = await params
  // The suggestions (ADR 0032) are not the page: a failure of their reads only leaves their rails out.
  const [creator, listings, portfolio, posts, feedback, categories, { data: similar }, { data: alsoContacted }] = await Promise.all([
    loadCreator(id),
    loadOrNotFound(serverApi.GET("/v1/creators/{id}/listings", { params: { path: { id } } })),
    loadOrNotFound(serverApi.GET("/v1/creators/{id}/portfolio-items", { params: { path: { id } } })),
    loadOrNotFound(serverApi.GET("/v1/creators/{id}/posts", { params: { path: { id } } })),
    loadOrNotFound(serverApi.GET("/v1/creators/{id}/feedback", { params: { path: { id } } })),
    unwrap(serverApi.GET("/v1/categories")),
    serverApi.GET("/v1/creators/{id}/similar", { params: { path: { id } } }),
    serverApi.GET("/v1/creators/{id}/also-contacted", { params: { path: { id } } }),
  ])
  // «С этим мастером также связывались» comes first; the similar masters do not repeat its showcases.
  const related = alsoContacted?.items ?? []
  const shown = new Set(related.map((item) => item.id))
  const similarOthers = (similar?.items ?? []).filter((item) => !shown.has(item.id))
  const allOfCategory = catalogHref("/creators", linkedCategory(categories.items, creator))
  const origin = await siteOrigin()
  const way = [{ name: SECTION_NAMES["/creators"], href: "/creators" }, { name: creator.category.name, href: allOfCategory }, { name: creator.displayName }]
  // A section with nothing to show is not a tab at all (AC-05).
  const tabs: ShowcaseTab[] = []
  if (portfolio.items.length > 0) tabs.push({ id: "portfolio", label: "Портфолио", content: <PortfolioList initial={portfolio} creatorId={id} /> })
  if (posts.items.length > 0) tabs.push({ id: "posts", label: "Посты", content: <PostList initial={posts} creatorId={id} /> })
  if (listings.items.length > 0) tabs.push({ id: "listings", label: "Услуги и товары", content: <ListingList initial={listings} creatorId={id} /> })
  if (creator.calculator) tabs.push({ id: "calculator", label: "Калькулятор", content: <CalculatorView calculator={creator.calculator} creatorId={id} /> })
  // The tab of feedback is always there: it holds the form for the people who may leave one (AC-47).
  tabs.push({ id: "feedback", label: creator.rating ? `Отзывы (${creator.rating.count})` : "Отзывы", content: <FeedbackTab creatorId={id} initial={feedback} /> })
  return (
    <SiteFrame>
      <main className="mx-auto max-w-6xl px-4 py-5 sm:py-8">
        <ViewBeacon subject="CREATOR" id={id} />
        <JsonLd data={creatorLd(origin, creator)} />
        <JsonLd data={breadcrumbLd(origin, way)} />
        <section className="border-b border-border">
          <CreatorProfileHeader creator={creator} categoryHref={allOfCategory}>
            {/* One row on a phone: «Поделиться» stands in the corner there, under the flag of a complaint. */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 lg:gap-2">
              <WriteButton creatorId={id} prominent className="max-sm:h-11 max-sm:min-w-20 max-sm:flex-1 max-sm:px-2 max-sm:py-2 max-sm:text-sm" />
              <SubscribeButton creatorId={id} initialCount={creator.subscribersCount} />
              {creator.calculator ? (
                // The calculator is a tab further down: the button opens it, so a buyer does not have to look for it.
                <Button asChild variant="outline" className="gap-2 max-sm:size-11 max-sm:p-0">
                  <a href="#calculator">
                    <Calculator aria-hidden className="size-4 max-sm:size-5" />
                    <span className="max-sm:sr-only">Рассчитать стоимость</span>
                  </a>
                </Button>
              ) : null}
              <ShareButton path={`/creators/${id}`} title={creator.displayName} label="Поделиться" iconOnPhone className="max-sm:absolute max-sm:top-11 max-sm:right-0 max-sm:size-11 max-sm:border-0 max-sm:bg-transparent max-sm:p-0 max-sm:dark:bg-transparent max-sm:text-muted-foreground max-sm:shadow-none" />
              <ComplaintButton targetKind="CREATOR" targetId={id} iconOnly="phone" className="max-sm:absolute max-sm:top-0 max-sm:right-0" />
            </div>
          </CreatorProfileHeader>
        </section>
        <section className="pt-3 sm:pt-6">
          <ShowcaseTabs tabs={tabs} />
        </section>
        {related.length > 0 ? (
          <CreatorsRail
            creators={related}
            head={{ title: "С этим мастером также связывались", href: allOfCategory, more: "Все мастера", source: "SIMILAR" }}
            subscribe={false}
            className="mt-8"
          />
        ) : null}
        {similarOthers.length > 0 ? (
          <CreatorsRail
            creators={similarOthers}
            head={{ title: "Похожие мастера", href: allOfCategory, more: "Все мастера", source: "SIMILAR" }}
            subscribe={false}
            className="mt-8"
          />
        ) : null}
      </main>
    </SiteFrame>
  )
}
