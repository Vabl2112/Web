import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import { cookies, headers } from 'next/headers'
import { ApiNotices } from '@/components/api-notices'
import { BetaFeedback } from '@/components/beta-feedback'
import { ChatProvider } from '@/components/messaging/chat-provider'
import { Metrika } from '@/components/metrika'
import { NavigationProgress } from '@/components/navigation-progress'
import { PushRenewal } from '@/components/push-renewal'
import { ThemeProvider } from '@/components/theme-provider'
import { ViewTracker } from '@/components/views/view-tracker'
import { AccountWatch } from '@/components/auth/account-watch'
import { FirstInvalid } from '@/components/first-invalid'
import { KnownAtStart } from '@/components/known-at-start'
import { SESSION_COOKIE, apiOfPerson, serverApi } from '@/lib/api/server'
import { readCabinet } from '@/lib/cabinet-start'
import { metrikaId } from '@/lib/metrika-server'
import { OPEN_GRAPH, siteOrigin } from '@/lib/site'
import { THEME_COLORS } from '@/lib/theme'
import { CABINET_HEADER, NONCE_HEADER, SESSION_MARKER_COOKIE } from '@/proxy'
import './globals.css'

// The site is in Russian: the Cyrillic part of the font loads with the page, not after the first text has been drawn without it.
const geist = Geist({ subsets: ["latin", "cyrillic"] });
// Only the calculator of the cabinet writes in it, so it loads where it is used. The class of its own would make it the font of the page:
// Safari reads the file for that alone, though every text stands in the other one.
const geistMono = Geist_Mono({ subsets: ["latin"], preload: false, variable: "--font-geist-mono" });

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: THEME_COLORS.light },
    { media: '(prefers-color-scheme: dark)', color: THEME_COLORS.dark },
  ],
}

export async function generateMetadata(): Promise<Metadata> {
  return {
    // The addresses in the head of every page (`canonical`, the picture of the preview) are absolute, under the address of the visitor.
    metadataBase: new URL(await siteOrigin()),
    title: 'EGG — витрины творческих людей',
    description: 'Находите мастеров, смотрите их работы и договаривайтесь напрямую.',
    openGraph: { ...OPEN_GRAPH, type: 'website' },
    twitter: { card: 'summary_large_image' },
    // One picture for a light and a dark tab. The search engines show it beside a result and want it larger than a tab does.
    icons: {
      icon: [
        { url: '/favicon.ico', sizes: '48x48' },
        { url: '/icon.svg', type: 'image/svg+xml' },
        { url: '/icon-192x192.png', type: 'image/png', sizes: '192x192' },
      ],
      apple: '/apple-icon.png',
    },
  }
}

/** Web analytics belong to the demo on Vercel only (OD-24): the build for the VM never loads the package. */
async function analytics() {
  if (process.env.VERCEL !== '1') return null
  const { Analytics } = await import('@vercel/analytics/next')
  return <Analytics />
}

/**
 * How long a page of the cabinet waits for the backend in all: one that is slower than this is asked by the browser, and the page shows its
 * frame meanwhile.
 */
const CABINET_LIMIT_MS = 800

/**
 * What the server knows before the browser asks: the features of the backend, that nobody is signed in when the browser has no marker
 * of a session, and the data of a page of the cabinet (ADR 0067). With them the first HTML already has the buttons and the content of the
 * page. A failure only leaves the browser to ask itself.
 */
async function knownAtStart() {
  const [jar, head] = await Promise.all([cookies(), headers()])
  const page = head.get(CABINET_HEADER)
  const limit = page ? AbortSignal.timeout(CABINET_LIMIT_MS) : undefined
  const answer = await serverApi.GET('/v1/meta/client-versions', { signal: limit }).catch(() => undefined)
  const api = limit ? apiOfPerson(jar.get(SESSION_COOKIE)?.value, limit) : null
  return {
    versions: answer?.data,
    guest: !jar.get(SESSION_MARKER_COOKIE)?.value,
    personal: page && api && answer?.data ? await readCabinet(page, answer.data.features, api) : [],
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const nonce = (await headers()).get(NONCE_HEADER) ?? undefined
  return (
    // The script of the theme changes the class of this element before React sees it (ADR 0049).
    <html lang="ru" className={`${geist.className} ${geistMono.variable}`} suppressHydrationWarning>
      <body className="font-sans antialiased">
        <ThemeProvider nonce={nonce}>
          <KnownAtStart {...await knownAtStart()}>
            <ChatProvider>{children}</ChatProvider>
            <AccountWatch />
            <PushRenewal />
            <ApiNotices />
            <FirstInvalid />
            <BetaFeedback />
            <ViewTracker />
            <NavigationProgress />
            <Metrika id={await metrikaId()} />
          </KnownAtStart>
        </ThemeProvider>
        {await analytics()}
      </body>
    </html>
  )
}
