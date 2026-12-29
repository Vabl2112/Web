"use client"

import { useState } from "react"
import Link from "@/components/link"
import { ArrowRight, ChevronDown, LogOut, Menu, Search } from "lucide-react"
import { FormAlert } from "@/components/auth/form-alert"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { initialsOf } from "@/lib/auth/initials"
import { useSession } from "@/lib/auth/session"
import { BetaFeedbackLine } from "@/components/beta-feedback"
import { CityLink } from "@/components/city-link"
import { CityMenu } from "@/components/city-menu"
import { useChat } from "@/components/messaging/chat-provider"
import { MessagesLink } from "@/components/messaging/messages-link"
import { NotificationsBell } from "@/components/notifications-bell"
import { ThemeMenu, ThemeRow } from "@/components/theme-switch"
import { CONTENT_ID } from "@/lib/content"
import { useFeatures } from "@/lib/features"
import { SEARCH_PATH } from "@/lib/search"
import { TENDERS_PATH } from "@/lib/tenders"

// The sections of the first prototype. Services and goods are one section here, one list of listings (the user's decision).
const navLinks = [
  { href: "/creators", label: "Мастера" },
  { href: "/gallery", label: "Фотогалерея" },
  { href: "/listings", label: "Услуги и товары" },
]

/** Everybody who signed in also has the feed (ADR 0025), first among the sections. */
const FEED_LINK = { href: "/feed", label: "Лента" }

/** An item of the account menu; one without an address opens the chat window instead of a page. */
interface AccountLink {
  href?: string
  label: string
}

/**
 * The links of the account menu: a master opens the cabinet with the showcase, a buyer the subscriptions and the way to become a master;
 * the orders and the board of requests while they are on; the administration only for an administrator (the API checks it again).
 */
export function accountLinks(isAdmin: boolean, isCreator: boolean, messaging: boolean, orders = false, tenders = false): AccountLink[] {
  return [
    isCreator ? { href: "/cabinet", label: "Кабинет" } : { href: "/cabinet/subscriptions", label: "Подписки" },
    ...(orders ? [{ href: "/cabinet/orders", label: "Заказы" }] : []),
    ...(tenders ? [{ href: TENDERS_PATH, label: "Биржа" }] : []),
    ...(messaging ? [{ label: "Сообщения" }] : []),
    { href: "/cabinet/account", label: "Настройки" },
    ...(isCreator ? [] : [{ href: "/cabinet", label: "Стать мастером" }]),
    ...(isAdmin ? [{ href: "/admin/moderation", label: "Модерация" }, { href: "/admin/metrics", label: "Метрики" }] : []),
  ]
}

function GuestButtons() {
  return (
    <div className="hidden items-center gap-2 sm:flex">
      <Button asChild variant="ghost" size="sm">
        <Link href="/login">Войти</Link>
      </Button>
      <Button asChild size="sm">
        <Link href="/register">
          Регистрация
          <ArrowRight aria-hidden className="size-4" />
        </Link>
      </Button>
    </div>
  )
}

export function Header() {
  const [isOpen, setIsOpen] = useState(false)
  const [leaving, setLeaving] = useState<"no" | "working" | "failed">("no")
  const { account, isLoading, isAdmin, isCreator, signOut } = useSession()
  const { messaging, orders, tenders } = useFeatures()
  const chat = useChat()
  const links = accountLinks(isAdmin, isCreator, messaging, orders, tenders)
  const sections = account !== null ? [FEED_LINK, ...navLinks] : navLinks

  const leave = async () => {
    setIsOpen(false)
    setLeaving("working")
    try {
      await signOut()
    } catch {
      setLeaving("failed")
    }
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <a
        href={`#${CONTENT_ID}`}
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-4 focus:z-10 focus:rounded-md focus:bg-foreground focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-background"
      >
        Перейти к содержанию
      </a>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-4 lg:gap-6">
          <Link href="/" className="touch-area flex items-center gap-1">
            <span className="text-2xl font-bold text-amber-500">EGG</span>
          </Link>
          <CityMenu />
        </div>

        {/* Desktop Navigation */}
        <nav className="hidden items-center gap-6 lg:flex">
          {sections.map((link) => (
            <CityLink
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-foreground transition-colors hover:text-foreground/70"
            >
              {link.label}
            </CityLink>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1 pl-1 max-sm:gap-0 sm:gap-3">
          <Button asChild variant="ghost" size="icon">
            <CityLink href={SEARCH_PATH} aria-label="Поиск">
              <Search className="size-5" />
            </CityLink>
          </Button>
          <ThemeMenu />
          {isLoading ? <div className="hidden size-9 sm:block" aria-hidden /> : null}
          {!isLoading && account === null ? <GuestButtons /> : null}
          {account !== null ? (
            <>
              <NotificationsBell />
              <MessagesLink />
              {/* Not modal: a window that opens from an item of a modal menu would leave the page unclickable after it closes. */}
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="hidden items-center gap-2 px-2 sm:flex">
                    {/* Its name is «Меню аккаунта, Имя» at every width: the name is said even where there is no room to show it. */}
                    <span className="sr-only">Меню аккаунта, </span>
                    <Avatar aria-hidden className="size-9">
                      <AvatarFallback>{initialsOf(account.name)}</AvatarFallback>
                    </Avatar>
                    <span className="max-w-32 truncate text-sm font-medium max-xl:sr-only">{account.name}</span>
                    <ChevronDown aria-hidden className="size-4 text-muted-foreground" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="truncate">{account.email}</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {links.map((link) => (
                    <DropdownMenuItem key={link.label} asChild={link.href !== undefined} onSelect={link.href ? undefined : () => chat.open()}>
                      {link.href ? <Link href={link.href}>{link.label}</Link> : link.label}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem disabled={leaving === "working"} onSelect={leave}>
                    <LogOut className="size-4" />
                    Выйти
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : null}

          {/* Mobile Menu */}
          <Sheet open={isOpen} onOpenChange={setIsOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden">
                <Menu className="size-5" />
                <span className="sr-only">Открыть меню</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-full max-w-xs p-0">
              {/* The links scroll between the name and the actions, so that "Выйти" is in sight on a short screen too. */}
              <div className="flex h-full flex-col overflow-y-auto">
                {/* The cross of the sheet is the one that SheetContent brings; the title names the dialog for a screen reader. */}
                <div className="flex h-12 shrink-0 items-center border-b border-border px-4">
                  <SheetTitle className="text-lg font-semibold">Меню</SheetTitle>
                  <SheetDescription className="sr-only">Разделы сайта и аккаунт.</SheetDescription>
                </div>

                {account !== null ? (
                  <div className="flex shrink-0 items-center gap-3 border-b border-border p-4">
                    <Avatar className="size-12">
                      <AvatarFallback>{initialsOf(account.name)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="truncate font-medium">{account.name}</p>
                      <p className="truncate text-sm text-muted-foreground">{account.email}</p>
                    </div>
                  </div>
                ) : null}

                {/* Mobile Navigation */}
                <nav className="flex min-h-40 flex-1 flex-col overflow-y-auto p-4">
                  {[...sections, ...(account !== null ? links : [])].map((link: AccountLink) => (
                    <SheetClose key={link.label} asChild>
                      {link.href ? (
                        <CityLink
                          href={link.href}
                          className="flex items-center py-3 text-base font-medium text-foreground transition-colors hover:text-foreground/70"
                        >
                          {link.label}
                        </CityLink>
                      ) : (
                        <button
                          type="button"
                          onClick={() => chat.open()}
                          className="flex items-center py-3 text-left text-base font-medium text-foreground transition-colors hover:text-foreground/70"
                        >
                          {link.label}
                        </button>
                      )}
                    </SheetClose>
                  ))}
                  <SheetClose asChild>
                    <BetaFeedbackLine className="flex items-center py-3 text-left text-base font-medium text-foreground transition-colors hover:text-foreground/70" />
                  </SheetClose>
                </nav>

                {/* Mobile Actions */}
                <div className="flex shrink-0 flex-col gap-2 border-t border-border p-4">
                  <ThemeRow />
                  {account !== null ? (
                    <Button variant="outline" disabled={leaving === "working"} onClick={leave}>
                      <LogOut className="size-4" />
                      Выйти
                    </Button>
                  ) : null}
                  {!isLoading && account === null ? (
                    <>
                      <SheetClose asChild>
                        <Button asChild variant="outline">
                          <Link href="/login">Войти</Link>
                        </Button>
                      </SheetClose>
                      <SheetClose asChild>
                        <Button asChild>
                          <Link href="/register">Регистрация</Link>
                        </Button>
                      </SheetClose>
                    </>
                  ) : null}
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
      {leaving === "failed" && account !== null ? (
        <div className="mx-auto max-w-7xl px-4 pb-3">
          <FormAlert message="Выйти не получилось, вы всё ещё в аккаунте. Проверьте интернет и попробуйте ещё раз." />
        </div>
      ) : null}
    </header>
  )
}
