'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronUp, Plus } from 'lucide-react';
import { Button } from '@/components/atoms/Button';
import { SearchInput } from '@/components/molecules/SearchInput';
import { initialTopics } from '@/lib/db/seed-data';

export interface AppHeaderProps {
  /** Topic links rendered on large screens. */
  topics?: readonly { slug: string; name: string }[];
}

export function AppHeader({ topics = initialTopics }: AppHeaderProps): React.ReactElement {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = React.useState('');

  // Keep the field in sync with a shared/back-navigated feed URL.
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    setQuery(params.get('q') ?? '');
  }, [pathname]);

  const handleSearch = React.useCallback(
    (value: string): void => {
      const trimmed = value.trim();
      const target = trimmed.length > 0 ? `/?q=${encodeURIComponent(trimmed)}` : '/';
      // Replace rather than push so typing never floods the history stack.
      router.replace(target, { scroll: false });
    },
    [router],
  );

  return (
    <header className="sticky top-0 z-30 border-b border-border-light bg-surface-light/85 backdrop-blur-md dark:border-border-dark dark:bg-surface-dark/85">
      <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center gap-3 px-4">
        <Link
          href="/"
          aria-label="LaunchTally home"
          className="flex shrink-0 items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/40"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-orange text-white shadow-sm">
            <ChevronUp aria-hidden="true" className="h-5 w-5" strokeWidth={3} />
          </span>
          <span className="hidden text-lg font-extrabold tracking-tight text-ink-light min-[400px]:inline dark:text-ink-dark">
            LaunchTally
          </span>
        </Link>

        <nav aria-label="Topics" className="hidden items-center gap-1 lg:flex">
          {topics.map((topic) => (
            <Link
              key={topic.slug}
              href={`/topics/${topic.slug}`}
              className="rounded-lg px-2.5 py-2 text-sm font-semibold text-ink-muted-light transition-colors duration-150 hover:bg-gray-100 hover:text-ink-light dark:text-ink-muted-dark dark:hover:bg-gray-800 dark:hover:text-ink-dark"
            >
              {topic.name}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2 md:max-w-sm">
          <SearchInput
            value={query}
            onChange={setQuery}
            onDebouncedChange={handleSearch}
            enableShortcut
            placeholder="Search launches…"
            className="min-w-0 flex-1"
          />
        </div>

        <Button
          variant="primary"
          size="sm"
          iconLeft={<Plus aria-hidden="true" className="h-4 w-4" />}
          onClick={() => router.push('/submit')}
          className="shrink-0 max-sm:h-11 max-sm:px-3"
        >
          <span className="hidden sm:inline">Submit</span>
          <span className="sr-only sm:hidden">Submit a launch</span>
        </Button>
      </div>
    </header>
  );
}
