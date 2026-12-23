"use client"

import { useEffect, useRef } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useChat } from "@/components/messaging/chat-provider"
import { badgeText } from "@/components/messaging/messages-link"
import type { SectionNavItem } from "@/components/section-nav"
import { useSession } from "@/lib/auth/session"
import { wasPublished } from "@/lib/cabinet"
import { useMyProfile } from "@/lib/cabinet-hooks"
import { useFeatures } from "@/lib/features"
import { useInboxSummary } from "@/lib/messaging-hooks"
import { TENDERS_PATH } from "@/lib/tenders"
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

/**
 * One item: on a narrow screen a tab of the row with an underline, as every row of sections of the site; on a wide one a line of the side
 * menu with the current one filled.
 */
function itemClass(active: boolean): string {
  return cn(
    "flex shrink-0 items-center gap-2 border-b-2 px-4 py-2 text-left text-sm font-medium whitespace-nowrap transition-colors",
    "lg:w-full lg:rounded-md lg:border-b-0 lg:px-3",
    active
      ? "border-foreground text-foreground lg:bg-muted"
      : "border-transparent text-foreground hover:text-foreground/70 lg:text-muted-foreground lg:hover:bg-muted/60 lg:hover:text-foreground",
  )
}

/**
 * The sections of the cabinet. A wide screen has a side menu in groups (the showcase, the account), so eleven sections no longer make one
 * long row; a narrow one keeps the row of tabs that moves sideways. One list serves both, so a section is never named twice.
 */
export function CabinetNav() {
  const chat = useChat()
  const pathname = usePathname()
  const { messaging, orders, tenders } = useFeatures()
  const { account, isCreator } = useSession()
  const { data } = useInboxSummary(messaging && account !== null)
  // Until the showcase is read the menu is the whole one, so that the sections of a published master do not jump.
  const { profile } = useMyProfile(isCreator)
  const unread = data?.unreadConversations ?? 0
  const published = profile === undefined || wasPublished(profile)
  const groups = cabinetGroupsOf(account !== null, isCreator, orders, published, tenders).filter((group) => group.items.length > 0 || (group.messages && messaging))
  const nav = useRef<HTMLElement>(null)
  // What the row holds: the orders and the messages come with the features, after the account, and push the sections to the right.
  const shape = groups.map((group) => group.items.map((item) => item.label).join(",") + (group.messages && messaging ? ",messages" : "")).join("|")
  // In the row of a phone the current section may be past the edge (Статистика, Настройки): the row moves to it, not the page, and again
  // whenever the row gets more items. The side menu of a wide screen does not scroll, so nothing moves there.
  useEffect(() => {
    const row = nav.current
    const current = row?.querySelector<HTMLElement>("[aria-current=page]")
    if (!row || !current || row.scrollWidth <= row.clientWidth) return
    const box = row.getBoundingClientRect()
    const item = current.getBoundingClientRect()
    if (item.left < box.left || item.right > box.right) row.scrollLeft += item.left - box.left - (box.width - item.width) / 2
  }, [pathname, shape])
  const link = (item: SectionNavItem) => {
    const active = item.exact ? pathname === item.href : pathname.startsWith(item.href)
    return (
      <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={itemClass(active)}>
        {item.label}
      </Link>
    )
  }
  return (
    <div className="border-b border-border lg:sticky lg:top-24 lg:w-56 lg:shrink-0 lg:border-b-0">
      <nav ref={nav} aria-label="Разделы кабинета" className="-mb-px flex gap-1 overflow-x-auto lg:mb-0 lg:flex-col lg:gap-5 lg:overflow-visible">
        {groups.map((group) => (
          <div key={group.title ?? group.items[0]?.label ?? "messages"} className="contents lg:flex lg:flex-col lg:gap-0.5">
            {group.title ? (
              <p className="hidden px-3 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase lg:block">{group.title}</p>
            ) : null}
            {group.items.map(link)}
            {group.messages && messaging ? (
              // The messages are a window over the page, not a section of the cabinet: this opens it.
              <button type="button" onClick={() => chat.open()} className={itemClass(false)}>
                Сообщения
                {unread > 0 ? (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[11px] dark:bg-red-600 font-semibold text-white">
                    {badgeText(unread)}
                  </span>
                ) : null}
              </button>
            ) : null}
          </div>
        ))}
      </nav>
    </div>
  )
}
