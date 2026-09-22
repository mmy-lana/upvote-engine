'use client';

import * as React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Compass } from 'lucide-react';
import { ProductFeed } from '@/components/organisms/ProductFeed';
import { TrendingSidebar } from '@/components/organisms/TrendingSidebar';
import { MainFeedLayout } from '@/components/templates/MainFeedLayout';
import { ProductFeedSkeleton } from '@/components/atoms/Skeleton';
import { useUpvote } from '@/hooks/useUpvote';
import { useProductsFeed } from '@/hooks/useProductsFeed';
import { initialTopics } from '@/lib/db/seed-data';
import { isTopicCategory } from '@/lib/utils/validators';
import { getTopicIcon } from '@/components/molecules/TopicPillList';

export default function TopicLeaderboardPage(): React.ReactElement {
  const params = useParams<{ slug: string }>();

  const slug = React.useMemo(() => {
    const value = params?.slug;
    if (typeof value === 'string') return value;
    if (Array.isArray(value)) return value[0] ?? '';
    return '';
  }, [params]);

  const topic = initialTopics.find((candidate) => candidate.slug === slug);
  const isKnownTopic = topic !== undefined && isTopicCategory(slug);

  const engine = useUpvote();
  const feed = useProductsFeed({
    products: engine.products,
    pageSize: 8,
    initialFilters: {
      timeWindow: 'all',
      sortBy: 'upvotes',
      selectedTopic: isKnownTopic ? slug : 'all',
    },
  });

  if (!isKnownTopic) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-col items-center gap-4 px-4 py-16 text-center">
        <Compass aria-hidden="true" className="h-8 w-8 text-gray-400" />
        <div>
          <h1 className="text-lg font-extrabold text-ink-light dark:text-ink-dark">
            Unknown topic
          </h1>
          <p className="mt-1 text-sm text-ink-muted-light dark:text-ink-muted-dark">
            There is no leaderboard for &ldquo;{slug}&rdquo;. Pick one of the topics below.
          </p>
        </div>

        <ul className="flex flex-wrap justify-center gap-2">
          {initialTopics.map((candidate) => {
            const Icon = getTopicIcon(candidate.iconName);

            return (
              <li key={candidate.id}>
                <Link
                  href={`/topics/${candidate.slug}`}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-border-light bg-surface-light px-3 text-xs font-semibold text-ink-muted-light transition-colors duration-150 hover:border-brand-orange hover:text-brand-orange dark:border-border-dark dark:bg-surface-dark dark:text-ink-muted-dark"
                >
                  <Icon aria-hidden="true" className="h-3.5 w-3.5" />
                  {candidate.name}
                </Link>
              </li>
            );
          })}
        </ul>

        <Link
          href="/"
          className="inline-flex h-11 items-center gap-1.5 rounded-lg bg-brand-orange px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-brand-hover"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Back to the feed
        </Link>
      </main>
    );
  }

  const TopicIcon = getTopicIcon(topic.iconName);

  return (
    <MainFeedLayout sidebar={<TrendingSidebar />}>
      <Link
        href="/"
        className="mb-3 inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-ink-muted-light transition-colors duration-150 hover:bg-gray-100 hover:text-ink-light dark:text-ink-muted-dark dark:hover:bg-gray-800 dark:hover:text-ink-dark"
      >
        <ArrowLeft aria-hidden="true" className="h-4 w-4" />
        All launches
      </Link>

      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-orange/10 text-brand-orange">
          <TopicIcon aria-hidden="true" className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h1 className="text-xl font-extrabold tracking-tight text-ink-light sm:text-2xl dark:text-ink-dark">
            {topic.name}
          </h1>
          <p className="mt-0.5 text-xs text-ink-muted-light sm:text-sm dark:text-ink-muted-dark">
            {topic.description}
          </p>
        </div>
      </div>

      <ProductFeed
        feed={feed}
        isLoading={!engine.isReady}
        upvotedIds={engine.upvotedIds}
        onUpvote={engine.toggleUpvote}
        isUpvotePending={engine.isPending}
        title={`${topic.name} leaderboard`}
        subtitle="All launches in this topic, ranked by upvotes."
      />
    </MainFeedLayout>
  );
}
