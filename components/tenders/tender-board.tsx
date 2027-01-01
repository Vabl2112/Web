"use client"

import Link from "@/components/link"
import { CityFilter } from "@/components/catalog/city-filter"
import { FilterPanel } from "@/components/catalog/filter-panel"
import { CategoryChips } from "@/components/catalog/filters"
import { MoreButton } from "@/components/catalog/more-button"
import { LoadFailure } from "@/components/load-failure"
import { sectionTabClass } from "@/components/section-nav"
import { TenderSummary } from "@/components/tenders/tender-summary"
import { TendersGate } from "@/components/tenders/tenders-gate"
import { Button } from "@/components/ui/button"
import { WaitingCount } from "@/components/waiting-count"
import { errorTextOf } from "@/lib/api/errors"
import { useSession } from "@/lib/auth/session"
import { useCategories, useMyProfile } from "@/lib/cabinet-hooks"
import { type CatalogQuery, filterCount } from "@/lib/catalog"
import { useTenderCounters, useTenderList } from "@/lib/tenders-hooks"
import { TENDERS_PATH, TENDER_LIST_TABS, TENDER_VIEW_TABS, type TenderListState, type TenderView, parseTenderView, tendersHref } from "@/lib/tenders"

type BoardFilter = Pick<CatalogQuery, "category" | "cityId" | "cityName">

const NEW_PATH = `${TENDERS_PATH}/new`

const INTRO: Record<TenderView, string> = {
  BOARD: "Покупатели описывают, что им нужно. Откликнитесь с ценой и сроком: покупатель выберет одного мастера, и получится заказ.",
  ANSWERED: "Заявки, на которые вы откликнулись. Пока заявка открыта, отклик можно изменить или отозвать.",
  MINE: "Опишите, что вам нужно: мастера сами предложат цену и срок, а вы выберете подходящего.",
}

/** A line of explanation in the place of a list, and the next step when there is one. */
function Notice({ text, href, label }: { text: string; href?: string; label?: string }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-border p-8 text-center">
      <p className="text-muted-foreground">{text}</p>
      {href ? (
        <Button asChild variant="outline">
          <Link href={href}>{label}</Link>
        </Button>
      ) : null}
    </div>
  )
}

function Empty({ view, state, filtered }: { view: TenderView; state: TenderListState; filtered: boolean }) {
  if (view === "BOARD") {
    return filtered ? (
      <Notice text="По этим условиям заявок нет." href={TENDERS_PATH} label="Показать все заявки" />
    ) : (
      <Notice text="Открытых заявок сейчас нет. Загляните позже." />
    )
  }
  if (view === "ANSWERED") return <Notice text="Вы ещё не откликались на заявки." href={TENDERS_PATH} label="Посмотреть заявки" />
  return state === "CLOSED" ? <Notice text="Завершённых заявок пока нет." /> : <Notice text="Открытых заявок у вас нет." href={NEW_PATH} label="Разместить заявку" />
}

/** Why a master sees no requests: the showcase is not published yet, or the administration has hidden it (ADR 0083). */
function NeedsShowcase() {
  const { profile } = useMyProfile()
  const hidden = (profile?.suspensionReasons.length ?? 0) > 0
  return (
    <Notice
      text={
        hidden
          ? "Заявки покупателей видят мастера с опубликованной витриной, а ваша сейчас скрыта. Причина написана в разделе «Обзор»."
          : "Заявки покупателей видят мастера с опубликованной витриной. Опубликуйте свою, и сможете откликаться."
      }
      href="/cabinet"
      label="К витрине"
    />
  )
}

function TenderPages({ view, state, filter }: { view: TenderView; state: TenderListState; filter: BoardFilter }) {
  const { items, error, isLoading, hasMore, loadingMore, loadMore, reread } = useTenderList(view, state, filter)
  if (error?.code === "PUBLIC_SHOWCASE_REQUIRED") return <NeedsShowcase />
  if (error && items.length === 0) return <LoadFailure message={errorTextOf(error)} onRetry={() => reread()} />
  if (isLoading) return <p className="text-sm text-muted-foreground">Загружаем…</p>
  if (items.length === 0) return <Empty view={view} state={state} filtered={Boolean(filter.category ?? filter.cityId)} />
  return (
    <div className="flex flex-col gap-6">
      <ul className="flex flex-col gap-4">
        {items.map((tender) => (
          <li key={tender.id}>
            <TenderSummary tender={tender} />
          </li>
        ))}
      </ul>
      <MoreButton hasMore={hasMore} loading={loadingMore} failure={null} onMore={() => void loadMore()} />
    </div>
  )
}

/** The category and the city: in a sheet on a phone, where they would push the requests off the first screen, and in a row above it. */
function BoardFilters({ filter }: { filter: BoardFilter }) {
  const categories = useCategories()
  const fields = (
    <>
      <CategoryChips categories={categories} basePath={TENDERS_PATH} query={filter} />
      <CityFilter basePath={TENDERS_PATH} query={filter} />
    </>
  )
  return (
    <>
      <FilterPanel active={filterCount(filter)}>{fields}</FilterPanel>
      <div className="hidden flex-col gap-3 sm:flex">{fields}</div>
    </>
  )
}

function Board({ view: requested, state, filter }: { view: string | undefined; state: TenderListState; filter: BoardFilter }) {
  const { account, isCreator } = useSession()
  const { data: counters } = useTenderCounters(account !== null && isCreator)
  if (account === null) return null
  const view = parseTenderView(requested, isCreator)
  const tabs: TenderView[] = ["BOARD", "ANSWERED", "MINE"]
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold">Биржа</h2>
        <Button asChild variant={isCreator ? "outline" : "default"}>
          <Link href={NEW_PATH}>Разместить заявку</Link>
        </Button>
      </div>
      {isCreator ? (
        <nav aria-label="Заявки" className="-mb-px flex gap-1 overflow-x-auto border-b border-border">
          {tabs.map((option) => (
            <Link key={option} href={tendersHref(option)} className={sectionTabClass(option === view)} aria-current={option === view ? "page" : undefined}>
              <span>
                {TENDER_VIEW_TABS[option]}
                {option === "MINE" ? <WaitingCount count={counters?.withBids} /> : null}
              </span>
            </Link>
          ))}
        </nav>
      ) : null}
      <p className="text-sm text-muted-foreground">{INTRO[view]}</p>
      {view === "BOARD" ? <BoardFilters filter={filter} /> : null}
      {view === "MINE" ? (
        <nav aria-label="Состояние заявок" className="flex gap-2">
          {(["OPEN", "CLOSED"] as const).map((option) => (
            <Button key={option} asChild size="sm" variant={option === state ? "default" : "outline"}>
              <Link href={tendersHref("MINE", option)} aria-current={option === state ? "page" : undefined}>
                {TENDER_LIST_TABS[option]}
              </Link>
            </Button>
          ))}
        </nav>
      ) : null}
      <TenderPages view={view} state={state} filter={filter} />
    </section>
  )
}

/**
 * "Биржа" of the cabinet (ADR 0047). A master has the open requests of the buyers with the filters, the ones they answered, and their own;
 * a person without a showcase has only their own.
 */
export function TenderBoard(props: { view: string | undefined; state: TenderListState; filter: BoardFilter }) {
  return (
    <TendersGate>
      <Board {...props} />
    </TendersGate>
  )
}
