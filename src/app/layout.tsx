import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import './globals.css';
import { AppHeader } from '@/components/organisms/AppHeader';
import { BottomNav } from '@/components/organisms/BottomNav';

const SITE_URL = 'https://upvote-engine.vercel.app';
const SITE_TITLE = 'UpvoteEngine - Discover and Upvote Next-Gen Products';
const SITE_DESCRIPTION =
  'Curated daily showcase of innovative tools, apps, and platforms with an optimistic upvote engine.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  // BATCH-04 (SEO-001): './' resolves against the current route in Next's
  // metadata resolver, so every page gets a self-referential canonical.
  alternates: {
    canonical: './',
  },
  applicationName: 'UpvoteEngine',
  // BATCH-04 (SEO-002/003): icon set + web app manifest shipped in public/.
  manifest: '/site.webmanifest',
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/favicon.ico', sizes: 'any' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    type: 'website',
    url: './',
    siteName: 'UpvoteEngine',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'UpvoteEngine' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ['/og-image.png'],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FBFBFB' },
    { media: '(prefers-color-scheme: dark)', color: '#0D1117' },
  ],
  width: 'device-width',
  initialScale: 1,
};

/**
 * Applies the OS colour scheme to `<html class="dark">` before first paint so
 * the class-based dark variants never flash the light theme.
 */
const THEME_BOOTSTRAP = `(function(){try{var m=window.matchMedia('(prefers-color-scheme: dark)');var apply=function(dark){document.documentElement.classList.toggle('dark',dark)};apply(m.matches);var onChange=function(event){apply(event.matches)};if(typeof m.addEventListener==='function'){m.addEventListener('change',onChange)}else if(typeof m.addListener==='function'){m.addListener(onChange)}}catch(error){}})();`;

export default async function RootLayout({
  children,
  modal,
}: {
  children: React.ReactNode;
  modal: React.ReactNode;
}) {
  // BATCH-04 strict CSP-nonce follow-up: `src/proxy.ts` mints a fresh nonce
  // per request and carries it on the `x-nonce` request header; reading
  // headers() also forces dynamic rendering so the nonce is per-response.
  // Next.js auto-applies the same nonce to its own inline scripts.
  const nonce = (await headers()).get('x-nonce') ?? undefined;

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} />
      </head>
      <body className="min-h-screen antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-brand-orange focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        >
          Skip to content
        </a>

        <AppHeader />

        <div id="main">{children}</div>

        <BottomNav />

        {modal}
      </body>
    </html>
  );
}
