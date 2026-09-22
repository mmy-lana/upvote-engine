'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Compass, Home, Plus } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

interface NavTab {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Route prefixes that should render this tab as active. */
  match: (pathname: string) => boolean;
  emphasized?: boolean;
}

const TABS: readonly NavTab[] = [
  { href: '/', label: 'Home', icon: Home, match: (pathname) => pathname === '/' },
  {
    href: '/#topics',
    label: 'Topics',
    icon: Compass,
    match: (pathname) => pathname.startsWith('/topics'),
  },
  {
    href: '/submit',
    label: 'Submit',
    icon: Plus,
    match: (pathname) => pathname.startsWith('/submit'),
    emphasized: true,
  },
];

/**
 * Mobile-only bottom tab bar (≤767px).
 *
 * Hidden while a product detail sheet is open, and on the submission flow where
 * the page owns its own sticky action bar, so the bottom of the viewport is
 * never double-stacked.
 */
export function BottomNav(): React.ReactElement | null {
  const pathname = usePathname();
  const router = useRouter();

  const isDetailOpen = pathname.startsWith('/posts/');
  const ownsBottomBar = pathname.startsWith('/submit');

  if (isDetailOpen || ownsBottomBar) return null;

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border-light bg-surface-light/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden dark:border-border-dark dark:bg-surface-dark/95"
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-around">
        {TABS.map((tab) => {
          const isActive = tab.match(pathname);
          const Icon = tab.icon;

          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                aria-current={isActive ? 'page' : undefined}
                onClick={(event) => {
                  // Hash links must scroll smoothly when already on the root path.
                  if (tab.href.includes('#')) {
                    event.preventDefault();
                    const targetId = tab.href.split('#')[1];
                    if (pathname === '/') {
                      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
                    } else {
                      router.push(tab.href);
                    }
                  }
                }}
                className={[
                  'flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors duration-150',
                  tab.emphasized
                    ? 'text-brand-orange'
                    : isActive
                      ? 'text-brand-orange'
                      : 'text-ink-muted-light dark:text-ink-muted-dark',
                ].join(' ')}
              >
                <span
                  className={[
                    'flex h-8 w-8 items-center justify-center rounded-full transition-colors duration-150',
                    tab.emphasized
                      ? 'bg-brand-orange text-white'
                      : isActive
                        ? 'bg-brand-orange/10'
                        : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <Icon aria-hidden="true" className="h-5 w-5" />
                </span>
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
