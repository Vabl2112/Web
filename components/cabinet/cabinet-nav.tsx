"use client"

import { useId, useState } from "react"
import Link from "@/components/link"
import { usePathname } from "next/navigation"
import { ChevronDown } from "lucide-react"
import { useChat } from "@/components/messaging/chat-provider"
import { badgeText } from "@/components/messaging/messages-link"
import type { SectionNavItem } from "@/components/section-nav"
import { useSession } from "@/lib/auth/session"
import { wasPublished } from "@/lib/cabinet"
import { useMyProfile } from "@/lib/cabinet-hooks"
import { useFeatures } from "@/lib/features"
import { useInboxSummary } from "@/lib/messaging-hooks"
import { useOrderCounters } from "@/lib/orders-hooks"
import { TENDERS_PATH } from "@/lib/tenders"
import { useTenderCounters } from "@/lib/tenders-hooks"
import { cn } from "@/lib/utils"

const SUBSCRIPTIONS: SectionNavItem = { href: "/cabinet/subscriptions", label: "Подписки" }
const SETTINGS: SectionNavItem = { href: "/cabinet/account", label: "Настройки" }
const ORDERS: SectionNavItem = { href: "/cabinet/orders", label: "Заказы" }
const TENDERS: SectionNavItem = { href: TENDERS_PATH, label: "Биржа" }

/** The sections of a showcase that a new master fills; the first page of the cabinet is its overview with the steps (ADR 0041). */
const SHOWCASE_ITEMS: SectionNavItem[] = [
  { href: "/cabinet", label: "Обзор", exact: true },
  { href: "/cabinet/profile", label: "Профиль" },
  { href: "/cabinet/listings", label: "Позиции" },
  { href: "/cabinet/portfolio", label: "Портфолио" },
]

/** The sections that nobody sees before the first publication: they join the menu once the showcase has been out (ADR 0041). */
const PUBLISHED_ITEMS: SectionNavItem[] = [
  { href: "/cabinet/posts", label: "Посты" },
  { href: "/cabinet/calculator", label: "Калькулятор" },
  { href: "/cabinet/statistics", label: "Статистика" },
]

/** A buyer has no showcase: `/cabinet` invites to create one. */
const BECOME_MASTER: SectionNavItem = { href: "/cabinet", label: "Стать мастером", exact: true }

/** A group of the menu: its title on a wide screen (the first group has none), and whether the button of the messages ends it. */
export interface CabinetGroup {
  title?: string
  items: SectionNavItem[]
  messages?: boolean
}

/**
 * The groups of the menu; until the account is read it is not known which sections are there. The orders (ADR 0029), the board of
 * requests (ADR 0047) and the messages come first, then the showcase of a master, then the account; a buyer ends with the way to become a master. A showcase that has never
 * been out shows only what a new master fills (ADR 0041).
 */
export function cabinetGroupsOf(known: boolean, isCreator: boolean, orders = false, published = true, tenders = false): CabinetGroup[] {
  if (!known) return []
  const talk: CabinetGroup = { items: [...(orders ? [ORDERS] : []), ...(tenders ? [TENDERS] : [])], messages: true }
  const account: CabinetGroup = { title: "Аккаунт", items: [SUBSCRIPTIONS, SETTINGS] }
  if (isCreator) return [talk, { title: "Витрина", items: published ? [...SHOWCASE_ITEMS, ...PUBLISHED_ITEMS] : SHOWCASE_ITEMS }, account]
  return [talk, account, { items: [BECOME_MASTER] }]
}

/** One item of the menu, with the current one filled. A narrow screen has two in a row, each as high as a finger. */
function itemClass(active: boolean): string {
  return cn(
    "flex min-h-11 w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-medium transition-colors lg:min-h-0",
    active ? "bg-muted text-foreground" : "text-foreground hover:bg-muted/60 lg:text-muted-foreground lg:hover:text-foreground",
  )
}

/** How much waits behind an item of the menu; nothing to do is no number (ADR 0038). */
function Count({ of }: { of: number | undefined }) {
  if (!of) return null
  return (
    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[11px] font-semibold text-white dark:bg-red-600">{badgeText(of)}</span>
  )
}

/** Every section there may be, for the name of the current one before the account is read. */
const ALL_ITEMS = [ORDERS, TENDERS, ...SHOWCASE_ITEMS, ...PUBLISHED_ITEMS, SUBSCRIPTIONS, SETTINGS]
const isCurrent = (item: SectionNavItem, pathname: string) => (item.exact ? pathname === item.href : pathname.startsWith(item.href))

/**
 * The sections of the cabinet in groups (the showcase, the account): a side menu on a wide screen. On a narrow one twelve sections in a row
 * hid each other past the edge, so there the menu opens under a button with the name of the current section (ADR 0061). One list serves
 * both, so a section is never named twice.
 */
export function CabinetNav() {
  const chat = useChat()
  const pathname = usePathname()
  const { messaging, orders, tenders } = useFeatures()
  const { account, isCreator } = useSession()
  const { data } = useInboxSummary(messaging && account !== null)
  const { data: counters } = useOrderCounters(orders && account !== null)
  const { data: requests } = useTenderCounters(tenders && account !== null)
  // Until the showcase is read the menu is the whole one, so that the sections of a published master do not jump.
  const { profile } = useMyProfile(isCreator)
  const unread = data?.unreadConversations ?? 0
  const published = profile === undefined || wasPublished(profile)
  const groups = cabinetGroupsOf(account !== null, isCreator, orders, published, tenders).filter((group) => group.items.length > 0 || (group.messages && messaging))
  const menu = useId()
  const current = groups.flatMap((group) => group.items).find((item) => isCurrent(item, pathname)) ?? ALL_ITEMS.find((item) => isCurrent(item, pathname))
  // The menu is open on the page it was opened on: a press on a section leads to another page and closes it.
  const [openOn, setOpenOn] = useState<string | null>(null)
  const open = openOn === pathname
  // What waits for the person in a section, as in the bell (ADR 0068).
  const waiting: Record<string, number | undefined> = { [ORDERS.href]: counters?.waitingForMe, [TENDERS.href]: requests?.withBids }
  const link = (item: SectionNavItem) => {
    const active = isCurrent(item, pathname)
    return (
      <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={itemClass(active)}>
        {item.label}
        <Count of={waiting[item.href]} />
      </Link>
    )
  }
  return (
    <div className="lg:sticky lg:top-24 lg:w-56 lg:shrink-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={menu}
        onClick={() => setOpenOn(open ? null : pathname)}
        className="flex min-h-11 w-full items-center gap-2 rounded-lg border border-border bg-card px-3 text-left font-medium lg:hidden"
      >
        <span className="min-w-0 flex-1 truncate">
          <span className="sr-only">Раздел: </span>
          {current?.label ?? "Разделы"}
        </span>
        <ChevronDown aria-hidden className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      <nav
        id={menu}
        aria-label="Разделы кабинета"
        className={cn("flex-col gap-3 max-lg:mt-2 max-lg:rounded-lg max-lg:border max-lg:border-border max-lg:bg-card max-lg:p-2 lg:flex lg:gap-5", open ? "flex" : "hidden")}
      >
        {groups.map((group) => (
          <div key={group.title ?? group.items[0]?.label ?? "messages"} className="grid grid-cols-2 gap-0.5 lg:flex lg:flex-col">
            {group.title ? (
              <p className="col-span-2 px-3 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{group.title}</p>
            ) : null}
            {group.items.map(link)}
            {group.messages && messaging ? (
              // The messages are a window over the page, not a section of the cabinet: this opens it.
              <button
                type="button"
                onClick={() => {
                  setOpenOn(null)
                  chat.open()
                }}
                className={itemClass(false)}
              >
                Сообщения
                <Count of={unread} />
              </button>
            ) : null}
          </div>
        ))}
      </nav>
    </div>
  )
}
