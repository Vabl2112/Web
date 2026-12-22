"use client"

import { WaitingCount } from "@/components/admin/waiting-count"
import { SectionNav, type SectionNavItem } from "@/components/section-nav"
import { useModerationCounters } from "@/lib/admin-hooks"
import { waitingForReview } from "@/lib/moderation"

/** The sections of the administration, with how much waits in those that have a queue. */
export function AdminNav() {
  const { data: counters } = useModerationCounters()
  const items: SectionNavItem[] = [
    { href: "/admin/moderation", label: "Модерация", extra: <WaitingCount count={counters && waitingForReview(counters)} /> },
    { href: "/admin/complaints", label: "Жалобы", extra: <WaitingCount count={counters?.openComplaints} /> },
    { href: "/admin/people", label: "Люди" },
    { href: "/admin/categories", label: "Категории" },
    { href: "/admin/switches", label: "Функции" },
    { href: "/admin/front-page", label: "Главная" },
    { href: "/admin/metrics", label: "Метрики" },
    { href: "/admin/search", label: "Поиск" },
  ]
  return <SectionNav label="Администрирование" items={items} />
}
