import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AppHeader } from '@/components/organisms/AppHeader';
import { BottomNav } from '@/components/organisms/BottomNav';

export const metadata: Metadata = {
  title: 'UpvoteEngine - Discover and Upvote Next-Gen Products',
  description:
    'Curated daily showcase of innovative tools, apps, and platforms with an optimistic upvote engine.',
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

export default function RootLayout({
  children,
  modal,
}: {
  children: React.ReactNode;
  modal: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} />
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
