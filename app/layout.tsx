import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import { ApiNotices } from '@/components/api-notices'
import { BetaFeedback } from '@/components/beta-feedback'
import { ChatProvider } from '@/components/messaging/chat-provider'
import { Metrika } from '@/components/metrika'
import { ThemeProvider } from '@/components/theme-provider'
import { ViewTracker } from '@/components/views/view-tracker'
import { metrikaId } from '@/lib/metrika-server'
import { OPEN_GRAPH } from '@/lib/site'
import './globals.css'

const geist = Geist({ subsets: ["latin"] });
const geistMono = Geist_Mono({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: 'EGG — витрины творческих людей',
  description: 'Находите мастеров, смотрите их работы и договаривайтесь напрямую.',
  openGraph: { ...OPEN_GRAPH, type: 'website' },
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

/** Web analytics belong to the demo on Vercel only (OD-24): the build for the VM never loads the package. */
async function analytics() {
  if (process.env.VERCEL !== '1') return null
  const { Analytics } = await import('@vercel/analytics/next')
  return <Analytics />
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    // The script of the theme changes the class of this element before React sees it (ADR 0049).
    <html lang="ru" className={`${geist.className} ${geistMono.className}`} suppressHydrationWarning>
      <body className="font-sans antialiased">
        <ThemeProvider>
          <ChatProvider>{children}</ChatProvider>
          <ApiNotices />
          <BetaFeedback />
          <ViewTracker />
          <Metrika id={await metrikaId()} />
        </ThemeProvider>
        {await analytics()}
      </body>
    </html>
  )
}
