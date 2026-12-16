import type { Metadata, Viewport } from 'next'
import { Fraunces, Hanken_Grotesk, JetBrains_Mono } from 'next/font/google'
import { Providers } from '@/components/providers'
import { SITE_URL } from '@/lib/site'
import './globals.css'

// Display: serifa com eixo "soft" (números e títulos). Texto: grotesca humanista. Registro: mono de dev.
const fraunces = Fraunces({
  variable: '--font-fraunces',
  subsets: ['latin'],
  style: ['normal', 'italic'],
  axes: ['SOFT', 'WONK', 'opsz'],
  display: 'swap',
})
const hanken = Hanken_Grotesk({ variable: '--font-hanken', subsets: ['latin'], display: 'swap' })
const jetbrains = JetBrains_Mono({ variable: '--font-jetbrains', subsets: ['latin'], display: 'swap' })

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'reflog: GitHub activity tracker for developers',
    template: '%s | reflog',
  },
  description:
    'Track commits, streaks, and pull requests from all your GitHub repos. Spot your patterns, stay motivated, share your progress. The developer productivity dashboard that actually ships.',
  keywords: [
    'github streak tracker',
    'developer metrics',
    'commit tracker',
    'github analytics',
    'coding streak',
    'developer dashboard',
    'github productivity',
  ],
  authors: [{ name: 'reflog' }],
  creator: 'reflog',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: SITE_URL,
    siteName: 'reflog',
    title: 'reflog: GitHub activity tracker for developers',
    description: 'Track commits, streaks, and PRs across all your repos. The Strava for developers.',
    images: [{ url: '/og-default.png', width: 1200, height: 630, alt: 'reflog: developer metrics dashboard' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'reflog: GitHub activity tracker for developers',
    description: 'Track commits, streaks, and PRs across all your repos.',
    images: ['/og-default.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '48x48' },
      { url: '/favicon.svg', type: 'image/svg+xml', sizes: 'any' },
    ],
    apple: '/apple-touch-icon.png',
  },
  manifest: '/manifest.webmanifest',
  appleWebApp: { title: 'reflog', statusBarStyle: 'black' },
}

export const viewport: Viewport = { themeColor: '#0b0a08' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark h-full">
      <body
        className={`${fraunces.variable} ${hanken.variable} ${jetbrains.variable} antialiased h-full`}
        suppressHydrationWarning
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
