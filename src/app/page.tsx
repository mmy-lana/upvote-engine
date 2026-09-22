'use client';

import * as React from 'react';
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { X } from 'lucide-react';
import { ProductFeed } from '@/components/organisms/ProductFeed';
import { TrendingSidebar } from '@/components/organisms/TrendingSidebar';
import { MainFeedLayout } from '@/components/templates/MainFeedLayout';
import { TopicPillList } from '@/components/molecules/TopicPillList';
import { ProductFeedSkeleton } from '@/components/atoms/Skeleton';
import { useUpvote } from '@/hooks/useUpvote';
import { useProductsFeed } from '@/hooks/useProductsFeed';
import { initialTopics } from '@/lib/db/seed-data';

/**
 * Topics are a fixed taxonomy (see the `TopicCategory` union), so the filter row
 * renders from the seed list rather than waiting on a storage read.
 */
function HomeFeed(): React.ReactElement {
  const searchParams = useSearchParams();
  const urlQuery = searchParams.get('q') ?? '';

  const engine = useUpvote();
  const feed = useProductsFeed({ products: engine.products, pageSize: 8 });
  const { setSearchQuery, setTimeWindow } = feed;

  // The header search drives the feed through the `?q=` parameter. A query that
  // arrives from the global search box widens the window to all time, otherwise
  // searching for a launch from yesterday would look like a dead end. Manually
  // narrowing the window afterwards still works, because this only runs when the
  // query itself changes.
  React.useEffect(() => {
    setSearchQuery(urlQuery);
    if (urlQuery.trim().length > 0) setTimeWindow('all');
  }, [setSearchQuery, setTimeWindow, urlQuery]);

  const isLoading = !engine.isReady;

  return (
    <MainFeedLayout
      sidebar={<TrendingSidebar />}
    >
      {engine.error ? (
        <div
          role="alert"
          className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300"
        >
          <p className="min-w-0 flex-1">{engine.error}</p>
          <button
            type="button"
            onClick={engine.clearError}
            aria-label="Dismiss upvote error"
            className="shrink-0 rounded p-0.5 hover:bg-red-100 dark:hover:bg-red-500/20"
          >
            <X aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      <ProductFeed
        feed={feed}
        isLoading={isLoading}
        upvotedIds={engine.upvotedIds}
        onUpvote={engine.toggleUpvote}
        isUpvotePending={engine.isPending}
        title={urlQuery.length > 0 ? `Results for “${urlQuery}”` : 'Today’s launches'}
        topicPills={
          <div id="topics" className="scroll-mt-24">
            <TopicPillList
              topics={initialTopics}
              selected={feed.filters.selectedTopic}
              onSelect={feed.setTopic}
              counts={feed.topicCounts}
            />
          </div>
        }
      />
    </MainFeedLayout>
  );
}

export default function HomePage(): React.ReactElement {
  return (
    <Suspense
      fallback={
        <MainFeedLayout sidebar={null}>
          <ProductFeedSkeleton count={5} />
        </MainFeedLayout>
      }
    >
      <HomeFeed />
    </Suspense>
  );
}
