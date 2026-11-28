'use client';

import * as React from 'react';
import { ArrowDownWideNarrow, Inbox, Loader2 } from 'lucide-react';
import type { ID, SortOption, TimeWindow } from '@/types';
import type { ProductDateGroup } from '@/lib/algorithms/bucketing';
import { ProductCard } from '@/components/molecules/ProductCard';
import { DateDivider } from '@/components/molecules/DateDivider';
import { DemoDataNotice } from '@/components/atoms/DemoDataNotice';
import { ProductFeedSkeleton } from '@/components/atoms/Skeleton';
import { Button } from '@/components/atoms/Button';
import type { UseProductsFeedResult } from '@/hooks/useProductsFeed';
import { TIME_WINDOW_LABELS } from '@/lib/algorithms/bucketing';
import { formatProductCount } from '@/lib/utils/formatting';

export interface ProductFeedProps {
  /** Feed state machine result — filtering, sorting, bucketing and pagination. */
  feed: UseProductsFeedResult;
  upvotedIds: ReadonlySet<ID>;
  onUpvote: (productId: ID) => void;
  isUpvotePending: (productId: ID) => boolean;
  /** Renders skeletons until the first storage read resolves. */
  isLoading?: boolean;
  /** Slot for the topic filter pills. */
  topicPills?: React.ReactNode;
  /** Heading copy, e.g. "Today's launches". */
  title?: string;
  subtitle?: string;
  className?: string;
}

const TIME_WINDOW_ORDER: readonly TimeWindow[] = ['today', 'yesterday', 'week', 'all'];

const SORT_OPTIONS: readonly { value: SortOption; label: string }[] = [
  { value: 'ranking', label: 'Trending' },
  { value: 'upvotes', label: 'Most upvoted' },
  { value: 'newest', label: 'Newest' },
  { value: 'comments', label: 'Most discussed' },
];

export function ProductFeed({
  feed,
  upvotedIds,
  onUpvote,
  isUpvotePending,
  isLoading = false,
  topicPills,
  title = 'Launch feed',
  subtitle,
  className = '',
}: ProductFeedProps): React.ReactElement {
  const groups: readonly ProductDateGroup[] = feed.groups;
  const showEmptyState = !isLoading && feed.isEmpty;

  return (
    <section
      aria-labelledby="feed-heading"
      className={['flex flex-col gap-4', className].filter(Boolean).join(' ')}
    >
      <DemoDataNotice />

      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1
              id="feed-heading"
              className="text-xl font-extrabold tracking-tight text-ink-light sm:text-2xl dark:text-ink-dark"
            >
              {title}
            </h1>
            <p className="mt-0.5 text-xs text-ink-muted-light sm:text-sm dark:text-ink-muted-dark">
              {subtitle ??
                (isLoading
                  ? 'Loading the latest launches…'
                  : `${formatProductCount(feed.matchCount)} matching your filters`)}
            </p>
          </div>

          <label className="flex shrink-0 items-center gap-2 text-xs font-semibold text-ink-muted-light dark:text-ink-muted-dark">
            <ArrowDownWideNarrow aria-hidden="true" className="h-4 w-4" />
            <span className="sr-only sm:not-sr-only">Sort by</span>
            <select
              value={feed.filters.sortBy}
              onChange={(event) => feed.setSortBy(event.target.value as SortOption)}
              className="h-11 rounded-lg border border-border-light bg-surface-light px-2 text-xs font-semibold text-ink-light transition-colors duration-150 hover:border-gray-300 focus:border-brand-orange focus:ring-2 focus:ring-brand-orange/25 focus:outline-none dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div
          role="group"
          aria-label="Filter by time window"
          className="scrollbar-none -mx-1 flex items-center gap-1 overflow-x-auto px-1"
        >
          {TIME_WINDOW_ORDER.map((window) => {
            const isActive = feed.filters.timeWindow === window;

            return (
              <button
                key={window}
                type="button"
                onClick={() => feed.setTimeWindow(window)}
                aria-pressed={isActive}
                className={[
                  'inline-flex min-h-[44px] shrink-0 items-center rounded-lg px-3.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/40 sm:px-3',
                  isActive
                    ? 'bg-ink-light text-white dark:bg-ink-dark dark:text-canvas-dark'
                    : 'text-ink-muted-light hover:bg-gray-100 hover:text-ink-light dark:text-ink-muted-dark dark:hover:bg-gray-800 dark:hover:text-ink-dark',
                ].join(' ')}
              >
                {TIME_WINDOW_LABELS[window]}
              </button>
            );
          })}
        </div>

        {topicPills}
      </header>

      {isLoading ? (
        <ProductFeedSkeleton count={5} />
      ) : showEmptyState ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border-light bg-surface-light px-6 py-12 text-center dark:border-border-dark dark:bg-surface-dark">
          <Inbox aria-hidden="true" className="h-7 w-7 text-gray-400" />
          <div>
            <p className="text-sm font-bold text-ink-light dark:text-ink-dark">
              No launches match these filters
            </p>
            <p className="mt-1 text-xs text-ink-muted-light dark:text-ink-muted-dark">
              Try a different time window, clear the search box, or reset the filters below.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={feed.resetFilters}>
            Reset filters
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {groups.map((group) => (
            <div key={group.dateKey} className="flex flex-col gap-3">
              <DateDivider
                label={group.label}
                dateKey={group.dateKey}
                count={group.products.length}
              />
              <ul className="flex flex-col gap-3">
                {group.products.map((product) => (
                  <li key={product.id}>
                    <ProductCard
                      product={product}
                      rank={product.dailyRank}
                      hasUpvoted={upvotedIds.has(product.id)}
                      onUpvote={onUpvote}
                      isUpvotePending={isUpvotePending(product.id)}
                    />
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {feed.hasMore ? (
            <div className="flex justify-center pt-1">
              <Button variant="secondary" size="md" onClick={feed.loadMore}>
                Load more launches
              </Button>
            </div>
          ) : null}
        </div>
      )}

      {isLoading && feed.matchCount > 0 ? (
        <p className="flex items-center justify-center gap-2 text-xs text-ink-muted-light dark:text-ink-muted-dark">
          <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
          Syncing local launches
        </p>
      ) : null}
    </section>
  );
}
