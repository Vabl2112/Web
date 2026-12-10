"use client"

import { useChat } from "@/components/messaging/chat-provider"
import { badgeText } from "@/components/messaging/messages-link"
import { SectionNav, type SectionNavItem, sectionTabClass } from "@/components/section-nav"
import { useSession } from "@/lib/auth/session"
import { useFeatures } from "@/lib/features"
import { useInboxSummary } from "@/lib/messaging-hooks"

const SUBSCRIPTIONS: SectionNavItem = { href: "/cabinet/subscriptions", label: "Подписки" }
const SETTINGS: SectionNavItem = { href: "/cabinet/account", label: "Настройки" }
const ORDERS: SectionNavItem = { href: "/cabinet/orders", label: "Заказы" }

/** A master has the sections of the showcase and also what a buyer has. */
const MASTER_ITEMS: SectionNavItem[] = [
  { href: "/cabinet", label: "Витрина", exact: true },
  { href: "/cabinet/profile", label: "Профиль" },
  { href: "/cabinet/listings", label: "Позиции" },
  { href: "/cabinet/portfolio", label: "Портфолио" },
  { href: "/cabinet/posts", label: "Посты" },
  { href: "/cabinet/calculator", label: "Калькулятор" },
  { href: "/cabinet/statistics", label: "Статистика" },
  SUBSCRIPTIONS,
]

/** A buyer sees only what is theirs; the sections of a showcase come with the showcase, and `/cabinet` invites to create one. */
const BUYER_ITEMS: SectionNavItem[] = [SUBSCRIPTIONS]
const BUYER_TAIL: SectionNavItem[] = [SETTINGS, { href: "/cabinet", label: "Стать мастером", exact: true }]

/**
 * The tabs before the messages and after them; until the account is read it is not known which sections are there. The orders (ADR 0029)
 * come first while they are on.
 */
export function cabinetSectionsOf(
  known: boolean,
  isCreator: boolean,
  orders = false,
): { items: SectionNavItem[]; tail: SectionNavItem[] } {
  if (!known) return { items: [], tail: [] }
  const items = isCreator ? MASTER_ITEMS : BUYER_ITEMS
  return { items: orders ? [ORDERS, ...items] : items, tail: isCreator ? [SETTINGS] : BUYER_TAIL }
}

export function CabinetNav() {
  const chat = useChat()
  const { messaging, orders } = useFeatures()
  const { account, isCreator } = useSession()
  const { data } = useInboxSummary(messaging && account !== null)
  const unread = data?.unreadConversations ?? 0
  const { items, tail } = cabinetSectionsOf(account !== null, isCreator, orders)
  return (
    <SectionNav label="Разделы кабинета" items={items} tail={tail}>
      {messaging ? (
        // The messages are a window over the page, not a section of the cabinet: this opens it.
        <button type="button" onClick={() => chat.open()} className={sectionTabClass(false)}>
          Сообщения
          {unread > 0 ? (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[11px] font-semibold text-white">
              {badgeText(unread)}
            </span>
          ) : null}
        </button>
      ) : null}
    </SectionNav>
  )
}
