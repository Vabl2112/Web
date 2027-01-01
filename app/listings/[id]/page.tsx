import { cache } from "react"
import Link from "@/components/link"
import type { Metadata } from "next"
import { Clock, MapPin, Package, Truck, Wallet, type LucideIcon } from "lucide-react"
import { Breadcrumbs } from "@/components/catalog/breadcrumbs"
import { ListingActions, ListingBar } from "@/components/catalog/listing-actions"
import { RecentlyViewed } from "@/components/catalog/recently-viewed"
import { ListingsRail } from "@/components/feed/feed-rails"
import { ListingPhotos } from "@/components/catalog/listing-photos"
import { EggImage } from "@/components/egg-image"
import { JsonLd } from "@/components/json-ld"
import { SiteFrame } from "@/components/site-frame"
import { ViewBeacon } from "@/components/views/view-tracker"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { initialsOf } from "@/lib/auth/initials"
import { unwrap } from "@/lib/api/answers"
import { loadOrNotFound, serverApi } from "@/lib/api/server"
import { largestSrcOf } from "@/lib/image-srcset"
import { LISTING_TYPE_LABELS, type Category, type Listing, catalogHref, linkedCategory } from "@/lib/catalog"
import { formatListingPrice, readyPriceOf } from "@/lib/format"
import { listingLd } from "@/lib/json-ld"
import { type Crumb, SECTION_NAMES, pageMetadata, snippetOf } from "@/lib/seo"
import { siteOrigin } from "@/lib/site"

type Props = { params: Promise<{ id: string }> }

/** How many other listings of the maker stand under a listing; the link of the rail leads to all of them. */
const MORE_OF_MAKER = 8

const loadListing = cache((id: string) => loadOrNotFound(serverApi.GET("/v1/listings/{id}", { params: { path: { id } } })))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const listing = await loadListing((await params).id)
  const photo = listing.photos[0]
  const place = listing.city ? `, ${listing.city.name}` : ""
  return pageMetadata({
    title: `${listing.title}: ${priceText(listing)}`,
    description: snippetOf(`${listing.creator.displayName}${place}. ${listing.description || `${listing.category.name}: цена, фотографии и отзывы о мастере.`}`),
    path: `/listings/${listing.id}`,
    image: photo ? largestSrcOf(photo) : undefined,
  })
}

/** The price inside a phrase: "от 1 500 ₽", "по договорённости". */
const priceText = (listing: Listing) => {
  const text = formatListingPrice(listing)
  return `${text[0].toLowerCase()}${text.slice(1)}`
}

/** The way to a listing: the section, its category and its subcategory. */
function wayTo(listing: Listing, categories: Category[]): Crumb[] {
  const { category, subcategory } = linkedCategory(categories, listing)
  return [
    { name: SECTION_NAMES["/listings"], href: "/listings" },
    { name: listing.category.name, href: catalogHref("/listings", { category }) },
    ...(listing.subcategory ? [{ name: listing.subcategory.name, href: catalogHref("/listings", { category, subcategory }) }] : []),
  ]
}

interface Fact {
  icon: LucideIcon
  text: string
}

/** The fact that belongs to one type of listing only: how long a service takes, whether a product is in stock, the lead time of an order. */
function typeFact(listing: Listing): Fact | null {
  if (listing.type === "SERVICE" && listing.durationText) return { icon: Clock, text: `Длительность: ${listing.durationText}` }
  if (listing.type === "READY_PRODUCT" && listing.inStock !== undefined) return { icon: Package, text: listing.inStock ? "В наличии" : "Нет в наличии" }
  if (listing.type === "MADE_TO_ORDER" && listing.leadTimeDays !== undefined) return { icon: Clock, text: `Срок изготовления: ${listing.leadTimeDays} дн.` }
  return null
}

/**
 * The facts under the price, each with its icon: the one of the type, the place, the delivery and how one pays, which a guest is told
 * before the registration (ADR 0065). Nothing is shown for what the API did not send.
 */
function factsOf(listing: Listing, nationwide: boolean): Fact[] {
  const facts: (Fact | null)[] = [
    typeFact(listing),
    listing.city ? { icon: MapPin, text: listing.city.name } : nationwide ? { icon: MapPin, text: "Мастер работает по всей стране" } : null,
    listing.deliveryAvailable ? { icon: Truck, text: "Возможна доставка" } : null,
    { icon: Wallet, text: "Оплата напрямую мастеру: EGG деньги не принимает" },
  ]
  return facts.filter((fact): fact is Fact => fact !== null)
}

/**
 * One listing, with the look of its card in the lists: the photos in rounded frames, the type, the title, the price in bold, the maker as
 * a row with an avatar that leads to the showcase, and the buttons to order and to write (at the bottom of the window on a phone). A listing without photos is one column of a
 * readable width, not a half of the page with the other half empty.
 */
export default async function ListingPage({ params }: Props) {
  const listing = await loadListing((await params).id)
  // The calculator belongs to the showcase: one more read tells whether there is one. The other listings of the maker and the similar
  // ones of others are suggestions (ADR 0032). A failure of any of these reads only leaves its part out.
  const [categories, { data: creator }, { data: ofMaker }, { data: similar }] = await Promise.all([
    unwrap(serverApi.GET("/v1/categories")),
    serverApi.GET("/v1/creators/{id}", { params: { path: { id: listing.creator.id } } }),
    serverApi.GET("/v1/creators/{id}/listings", { params: { path: { id: listing.creator.id } } }),
    serverApi.GET("/v1/listings/{id}/similar", { params: { path: { id: listing.id } } }),
  ])
  const moreOfMaker = (ofMaker?.items ?? []).filter((other) => other.id !== listing.id).slice(0, MORE_OF_MAKER)
  const facts = factsOf(listing, creator?.nationwide === true)
  const origin = await siteOrigin()
  const way = wayTo(listing, categories.items)
  // The features of the list of the administrator first (ADR 0023), then the free notes of the creator: one block "Характеристики".
  const attributes: [string, string][] = [
    ...listing.features.map((feature): [string, string] => [feature.name, feature.options.map((option) => option.name).join(", ")]),
    ...Object.entries(listing.attributes),
  ]
  const ordered = {
    id: listing.id,
    title: listing.title,
    readyPriceMinor: readyPriceOf(listing),
  }
  return (
    <SiteFrame>
      <main className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 sm:py-8">
        <ViewBeacon subject="LISTING" id={listing.id} />
        <JsonLd data={listingLd(origin, listing)} />
        <Breadcrumbs origin={origin} crumbs={way} current={listing.title} />
        <div className={listing.photos.length > 0 ? "grid grid-cols-1 gap-4 sm:gap-8 lg:grid-cols-2" : "max-w-3xl"}>
          {listing.photos.length > 0 ? <ListingPhotos photos={listing.photos} title={listing.title} /> : null}
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-3">
              <Badge variant="outline" className="w-fit">
                {LISTING_TYPE_LABELS[listing.type]}
              </Badge>
              <h1 className="text-2xl font-bold text-balance wrap-anywhere text-foreground sm:text-3xl">{listing.title}</h1>
              <p className="text-3xl font-bold text-foreground">{formatListingPrice(listing)}</p>
            </div>
            <Link
              href={`/creators/${listing.creator.id}`}
              className="group flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition-all hover:shadow-lg"
            >
              <Avatar className="size-10">
                {listing.creator.avatar ? (
                  <EggImage image={listing.creator.avatar} alt="" sizes="40px" className="size-full object-cover" />
                ) : (
                  <AvatarFallback>{initialsOf(listing.creator.displayName)}</AvatarFallback>
                )}
              </Avatar>
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-semibold text-foreground">{listing.creator.displayName}</span>
                <span className="text-sm text-muted-foreground">Открыть витрину</span>
              </span>
            </Link>
            <ListingActions creatorId={listing.creator.id} listing={ordered} pausedUntil={creator?.ordersPausedUntil} calculator={Boolean(creator?.calculator)} />
            <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
              {facts.map((fact) => (
                <li key={fact.text} className="flex items-center gap-2">
                  <fact.icon aria-hidden className="size-4 shrink-0" />
                  {fact.text}
                </li>
              ))}
            </ul>
            {listing.description ? (
              <section className="flex flex-col gap-2">
                <h2 className="text-lg font-semibold text-foreground">Описание</h2>
                <p className="leading-relaxed whitespace-pre-line text-foreground/90">{listing.description}</p>
              </section>
            ) : null}
            {attributes.length > 0 ? (
              <section className="rounded-2xl border border-border bg-card p-5">
                <h2 className="mb-3 text-lg font-semibold text-foreground">Характеристики</h2>
                <dl className="grid grid-cols-[fit-content(50%)_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
                  {attributes.map(([name, value]) => (
                    <div key={name} className="contents">
                      <dt className="text-muted-foreground">{name}</dt>
                      <dd className="text-foreground">{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ) : null}
          </div>
        </div>
        {moreOfMaker.length > 0 ? (
          <ListingsRail
            listings={moreOfMaker}
            head={{ title: "Ещё у мастера", href: `/creators/${listing.creator.id}#listings`, more: "Все услуги и товары" }}
          />
        ) : null}
        {similar && similar.items.length > 0 ? (
          <ListingsRail
            listings={similar.items}
            head={{ title: "Похожие", href: way[1].href ?? "/listings", more: "Смотреть все", source: "SIMILAR" }}
          />
        ) : null}
        {/* The listings this browser opened before (ADR 0032, level 2); this one joins them. */}
        <RecentlyViewed current={listing.id} />
        <ListingBar creatorId={listing.creator.id} listing={ordered} pausedUntil={creator?.ordersPausedUntil} price={formatListingPrice(listing)} />
      </main>
    </SiteFrame>
  )
}
