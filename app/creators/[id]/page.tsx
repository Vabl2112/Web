import { cache } from "react"
import type { Metadata } from "next"
import { Calculator } from "lucide-react"
import { CalculatorView } from "@/components/catalog/calculator-card"
import { CreatorProfileHeader } from "@/components/catalog/creator-profile-header"
import { ComplaintButton } from "@/components/complaint-button"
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
import { Button } from "@/components/ui/button"
import { loadOrNotFound, serverApi } from "@/lib/api/server"
import { catalogHref } from "@/lib/catalog"
import { largestSrcOf } from "@/lib/image-srcset"
import { OPEN_GRAPH } from "@/lib/site"

type Props = { params: Promise<{ id: string }> }

const MAX_DESCRIPTION = 160

// One read of the showcase serves both the title of the page and its body.
const loadCreator = cache((id: string) => loadOrNotFound(serverApi.GET("/v1/creators/{id}", { params: { path: { id } } })))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const creator = await loadCreator((await params).id)
  const description = creator.bio?.slice(0, MAX_DESCRIPTION)
  return {
    title: `${creator.displayName} — EGG`,
    description,
    // The preview of a link in a search or a messenger: the name, the words about the master and the avatar.
    openGraph: { ...OPEN_GRAPH, type: "profile", title: creator.displayName, description, images: creator.avatar ? [largestSrcOf(creator.avatar)] : undefined },
  }
}

export default async function CreatorPage({ params }: Props) {
  const { id } = await params
  // The suggestions (ADR 0032) are not the page: a failure of their reads only leaves their rails out.
  const [creator, listings, portfolio, posts, { data: similar }, { data: alsoContacted }] = await Promise.all([
    loadCreator(id),
    loadOrNotFound(serverApi.GET("/v1/creators/{id}/listings", { params: { path: { id } } })),
    loadOrNotFound(serverApi.GET("/v1/creators/{id}/portfolio-items", { params: { path: { id } } })),
    loadOrNotFound(serverApi.GET("/v1/creators/{id}/posts", { params: { path: { id } } })),
    serverApi.GET("/v1/creators/{id}/similar", { params: { path: { id } } }),
    serverApi.GET("/v1/creators/{id}/also-contacted", { params: { path: { id } } }),
  ])
  // «С этим мастером также связывались» comes first; the similar masters do not repeat its showcases.
  const related = alsoContacted?.items ?? []
  const shown = new Set(related.map((item) => item.id))
  const similarOthers = (similar?.items ?? []).filter((item) => !shown.has(item.id))
  const allOfCategory = catalogHref("/creators", { categoryId: creator.category.id })
  // A section with nothing to show is not a tab at all (AC-05).
  const tabs: ShowcaseTab[] = []
  if (portfolio.items.length > 0) tabs.push({ id: "portfolio", label: "Портфолио", content: <PortfolioList initial={portfolio} creatorId={id} /> })
  if (posts.items.length > 0) tabs.push({ id: "posts", label: "Посты", content: <PostList initial={posts} creatorId={id} /> })
  if (listings.items.length > 0) tabs.push({ id: "listings", label: "Услуги и товары", content: <ListingList initial={listings} creatorId={id} /> })
  if (creator.calculator) tabs.push({ id: "calculator", label: "Калькулятор", content: <CalculatorView calculator={creator.calculator} creatorId={id} /> })
  // The tab of feedback is always there: it holds the form for the people who may leave one (AC-47).
  tabs.push({ id: "feedback", label: creator.rating ? `Отзывы (${creator.rating.count})` : "Отзывы", content: <FeedbackTab creatorId={id} /> })
  return (
    <SiteFrame>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <ViewBeacon subject="CREATOR" id={id} />
        <section className="border-b border-border">
          <CreatorProfileHeader creator={creator}>
            <div className="flex flex-wrap items-center gap-4">
              <WriteButton creatorId={id} prominent />
              <SubscribeButton creatorId={id} initialCount={creator.subscribersCount} />
              {creator.calculator ? (
                // The calculator is a tab further down: the button opens it, so a buyer does not have to look for it.
                <Button asChild variant="outline" className="gap-2">
                  <a href="#calculator">
                    <Calculator aria-hidden className="size-4" />
                    Рассчитать стоимость
                  </a>
                </Button>
              ) : null}
            </div>
            <ComplaintButton targetKind="CREATOR" targetId={id} />
          </CreatorProfileHeader>
        </section>
        <section className="pt-6">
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
