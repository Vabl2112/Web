"use client"

import { NoAccess } from "@/components/admin/no-access"
import { QuickReviews } from "@/components/admin/quick-reviews"
import { BarChart } from "@/components/bar-chart"
import { Table, Tile } from "@/components/number-blocks"
import { FormAlert } from "@/components/auth/form-alert"
import { LoadFailure } from "@/components/load-failure"
import { api } from "@/lib/api/client"
import { errorTextOf } from "@/lib/api/errors"
import { useGet } from "@/lib/api/hooks"
import { ADMIN_PREFIX } from "@/lib/admin-hooks"
import { SHOWCASE_STATUS_LABELS } from "@/lib/cabinet"
import { formatCount, formatPrice } from "@/lib/format"
import { byMonth, formatRate, latestOf, monthLabel } from "@/lib/metrics"

const QUIET = { shouldRetryOnError: false, revalidateOnFocus: false } as const

const INQUIRY_SERIES = [
  { key: "newConversations", label: "Новые обращения", color: "bg-chart-1" },
  { key: "conversationsWithCreatorReply", label: "С ответом мастера", color: "bg-chart-2" },
] as const

const SHOWCASE_SERIES = [
  { key: "newlyPublished", label: "Опубликовано за месяц", color: "bg-chart-1" },
  { key: "activeShowcases", label: "Активных витрин", color: "bg-chart-2" },
] as const

const ORDER_SERIES = [
  { key: "newOrders", label: "Новые заказы", color: "bg-chart-1" },
  { key: "completedOrders", label: "Завершены", color: "bg-chart-2" },
] as const

const TENDER_SERIES = [
  { key: "newTenders", label: "Новые заявки", color: "bg-chart-1" },
  { key: "tendersWithBids", label: "С откликами", color: "bg-chart-2" },
] as const

const CURRENCY = "RUB"

/** The orders of each month and what has become of them by now (ADR 0066). */
function OrderNumbers() {
  const { data, error, mutate } = useGet(`${ADMIN_PREFIX}metrics-orders`, () => api.GET("/v1/admin/metrics/orders"), QUIET)
  const rows = byMonth(data?.buckets ?? []).map((bucket) => ({ ...bucket, month: monthLabel(bucket.periodStart) }))
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">Заказы по месяцам</h2>
      {error ? <LoadFailure message={errorTextOf(error)} onRetry={() => mutate()} /> : null}
      {data ? (
        <>
          <BarChart label="Заказы по месяцам" rows={rows} nameOf={(row) => row.month} series={ORDER_SERIES} />
          <Table
            name="Заказы по месяцам, таблица"
            head={["Месяц создания", "Новые", "Взяты в работу", "Завершены", "Отклонены", "Без ответа", "Отменены", "Сумма завершённых"]}
            rows={rows.map((bucket) => [
              bucket.month,
              formatCount(bucket.newOrders),
              formatCount(bucket.acceptedOrders),
              formatCount(bucket.completedOrders),
              formatCount(bucket.declinedOrders),
              formatCount(bucket.expiredOrders),
              formatCount(bucket.cancelledOrders),
              formatPrice(bucket.completedAmountMinor, CURRENCY),
            ])}
          />
        </>
      ) : null}
    </section>
  )
}

/** The board of requests in each month (ADR 0066). */
function TenderNumbers() {
  const { data, error, mutate } = useGet(`${ADMIN_PREFIX}metrics-tenders`, () => api.GET("/v1/admin/metrics/tenders"), QUIET)
  const rows = byMonth(data?.buckets ?? []).map((bucket) => ({ ...bucket, month: monthLabel(bucket.periodStart) }))
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">Биржа по месяцам</h2>
      {error ? <LoadFailure message={errorTextOf(error)} onRetry={() => mutate()} /> : null}
      {data ? (
        <>
          <BarChart label="Биржа по месяцам" rows={rows} nameOf={(row) => row.month} series={TENDER_SERIES} />
          <Table
            name="Биржа по месяцам, таблица"
            head={["Месяц создания", "Новые заявки", "С откликами", "Всего откликов", "Мастер выбран"]}
            rows={rows.map((bucket) => [bucket.month, formatCount(bucket.newTenders), formatCount(bucket.tendersWithBids), formatCount(bucket.bids), formatCount(bucket.chosenTenders)])}
          />
        </>
      ) : null}
    </section>
  )
}

/** The numbers of the pilot for the team: the inquiries and their replies, the orders, the board, the showcases, and the signs to look at. */
export function MetricsView() {
  const inquiries = useGet(`${ADMIN_PREFIX}metrics-inquiries`, () => api.GET("/v1/admin/metrics/inquiries"), QUIET)
  const showcases = useGet(`${ADMIN_PREFIX}metrics-showcases`, () => api.GET("/v1/admin/metrics/showcases"), QUIET)

  if (inquiries.error?.status === 403 || showcases.error?.status === 403) return <NoAccess />
  const failure = inquiries.error ?? showcases.error
  if (failure) return <FormAlert message={errorTextOf(failure)} />
  if (!inquiries.data || !showcases.data) return <p className="text-sm text-muted-foreground">Загружаем…</p>

  const inquiryRows = byMonth(inquiries.data.buckets)
  const showcaseRows = byMonth(showcases.data.buckets)
  const lastInquiry = latestOf(inquiries.data.buckets)
  const lastShowcase = latestOf(showcases.data.buckets)
  const inquiryData = inquiryRows.map((bucket) => ({ ...bucket, month: monthLabel(bucket.periodStart) }))
  const showcaseData = showcaseRows.map((bucket) => ({ ...bucket, month: monthLabel(bucket.periodStart) }))

  return (
    <div className="flex flex-col gap-10">
      <section aria-label="Сводка" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile title="Активных витрин" value={formatCount(lastShowcase?.activeShowcases ?? 0)} />
        <Tile title="Новых обращений за последний месяц" value={formatCount(lastInquiry?.newConversations ?? 0)} />
        <Tile title="Доля обращений с ответом" value={formatRate(lastInquiry?.replyRate)} note="сообщение мастера или шаг по заказу" />
        <Tile title="Ответили за 72 часа" value={formatRate(lastInquiry?.replyRateIn72h)} note="из тех, у кого срок вышел или ответ успел" />
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Обращения по месяцам</h2>
        <BarChart label="Обращения по месяцам" rows={inquiryData} nameOf={(row) => row.month} series={INQUIRY_SERIES} />
        <Table
          name="Обращения по месяцам, таблица"
          head={["Месяц", "Новые обращения", "С ответом", "Доля ответов", "За 72 часа", "Активных витрин"]}
          rows={inquiryData.map((bucket) => [
            bucket.month,
            formatCount(bucket.newConversations),
            formatCount(bucket.conversationsWithCreatorReply),
            formatRate(bucket.replyRate),
            formatRate(bucket.replyRateIn72h),
            formatCount(bucket.activeShowcases),
          ])}
        />
      </section>

      <OrderNumbers />
      <TenderNumbers />

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Витрины по месяцам</h2>
        <BarChart label="Витрины по месяцам" rows={showcaseData} nameOf={(row) => row.month} series={SHOWCASE_SERIES} />
        <Table
          name="Витрины по месяцам, таблица"
          head={["Месяц", "Опубликовано", "Активных витрин"]}
          rows={showcaseData.map((bucket) => [bucket.month, formatCount(bucket.newlyPublished), formatCount(bucket.activeShowcases)])}
        />
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Витрины по статусам сейчас</h2>
        <Table
          name="Витрины по статусам, таблица"
          head={["Статус", "Витрин"]}
          rows={showcases.data.byStatus.map((entry) => [SHOWCASE_STATUS_LABELS[entry.status], formatCount(entry.count)])}
        />
      </section>

      <QuickReviews />
    </div>
  )
}
