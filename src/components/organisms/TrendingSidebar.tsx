'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowUpRight, Check, Flame, Rocket, TrendingUp, Trophy } from 'lucide-react';
import type { MakerLeaderboardEntry, TopicTrend } from '@/types';
import { Avatar } from '@/components/atoms/Avatar';
import { Button } from '@/components/atoms/Button';
import { Input } from '@/components/atoms/Input';
import { SidebarSkeleton } from '@/components/atoms/Skeleton';
import { getMakerLeaderboard, getTopicTrends } from '@/lib/db/repository';
import { dbClient } from '@/lib/db/idb-client';
import { formatCompactNumber, formatProductCount } from '@/lib/utils/formatting';
import { getTopicIcon } from '@/components/molecules/TopicPillList';

const NEWSLETTER_STORAGE_KEY = 'ph_newsletter_subscription';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface TrendingSidebarProps {
  /** Number of makers to show in the leaderboard. */
  makerLimit?: number;
  className?: string;
}

export function TrendingSidebar({
  makerLimit = 5,
  className = '',
}: TrendingSidebarProps): React.ReactElement {
  const [trends, setTrends] = React.useState<TopicTrend[]>([]);
  const [makers, setMakers] = React.useState<MakerLeaderboardEntry[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);

  const [email, setEmail] = React.useState('');
  const [emailError, setEmailError] = React.useState<string | null>(null);
  const [isSubscribed, setIsSubscribed] = React.useState(false);

  const isMountedRef = React.useRef(true);

  React.useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const load = React.useCallback(async (): Promise<void> => {
    try {
      const [nextTrends, nextMakers] = await Promise.all([
        getTopicTrends(),
        getMakerLeaderboard(makerLimit),
      ]);
      if (!isMountedRef.current) return;
      setTrends(nextTrends);
      setMakers(nextMakers);
    } catch (error) {
      console.warn('[sidebar] Aggregates could not be loaded from storage.', error);
    } finally {
      if (isMountedRef.current) setIsLoading(false);
    }
  }, [makerLimit]);

  React.useEffect(() => {
    void load();
  }, [load]);

  React.useEffect(() => dbClient.subscribe(() => void load()), [load]);

  // Remember a previous subscription on this device.
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      setIsSubscribed(window.localStorage.getItem(NEWSLETTER_STORAGE_KEY) !== null);
    } catch {
      setIsSubscribed(false);
    }
  }, []);

  const handleSubscribe = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();

    const trimmed = email.trim();
    if (!EMAIL_PATTERN.test(trimmed)) {
      setEmailError('Enter a valid email address.');
      return;
    }

    try {
      // Never write the address in the clear: localStorage is readable by any
      // script on the origin. The local part is reduced to its first character.
      const atIndex = trimmed.indexOf('@');
      const maskedEmail =
        atIndex > 0 ? `${trimmed[0]}***${trimmed.slice(atIndex)}` : trimmed;

      window.localStorage.setItem(
        NEWSLETTER_STORAGE_KEY,
        JSON.stringify({
          token: maskedEmail,
          subscribedAt: new Date().toISOString(),
        }),
      );
      setEmailError(null);
      setIsSubscribed(true);
      setEmail('');
    } catch {
      setEmailError('This browser blocked local storage, so the signup was not saved.');
    }
  };

  if (isLoading) {
    return (
      <div className={className}>
        <SidebarSkeleton />
      </div>
    );
  }

  const topTrends = trends.slice(0, 6);
  const maxTrendUpvotes = topTrends[0]?.totalUpvotes ?? 1;

  return (
    <aside aria-label="Discover" className={['flex flex-col gap-5', className].filter(Boolean).join(' ')}>
      <section className="rounded-xl border border-border-light bg-surface-light p-4 dark:border-border-dark dark:bg-surface-dark">
        <h2 className="flex items-center gap-2 text-xs font-bold tracking-wide text-ink-light uppercase dark:text-ink-dark">
          <TrendingUp aria-hidden="true" className="h-4 w-4 text-brand-orange" />
          Trending topics
        </h2>

        <ul className="mt-3 flex flex-col gap-2.5">
          {topTrends.map((trend) => {
            const Icon = getTopicIcon(trend.topic.iconName);
            const share = maxTrendUpvotes > 0 ? trend.totalUpvotes / maxTrendUpvotes : 0;

            return (
              <li key={trend.topic.id}>
                <Link
                  href={`/topics/${trend.topic.slug}`}
                  className="group flex min-h-[44px] items-center gap-2.5 rounded-lg px-1 py-1 transition-colors duration-150 hover:bg-gray-50 dark:hover:bg-gray-800/60"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-ink-muted-light dark:bg-gray-800 dark:text-ink-muted-dark">
                    <Icon aria-hidden="true" className="h-3.5 w-3.5" />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-ink-light group-hover:text-brand-orange dark:text-ink-dark">
                        {trend.topic.name}
                      </span>
                      <span className="shrink-0 text-[11px] text-ink-muted-light tabular-nums dark:text-ink-muted-dark">
                        {formatCompactNumber(trend.totalUpvotes)}
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className="mt-1 block h-1 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800"
                    >
                      <span
                        className="block h-full rounded-full bg-brand-orange/70"
                        style={{ width: `${Math.max(6, Math.round(share * 100))}%` }}
                      />
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="rounded-xl border border-border-light bg-surface-light p-4 dark:border-border-dark dark:bg-surface-dark">
        <h2 className="flex items-center gap-2 text-xs font-bold tracking-wide text-ink-light uppercase dark:text-ink-dark">
          <Trophy aria-hidden="true" className="h-4 w-4 text-brand-orange" />
          Top makers of the week
        </h2>

        <ul className="mt-3 flex flex-col gap-3">
          {makers.map((entry, index) => (
            <li key={entry.maker.id} className="flex items-center gap-2.5">
              <span className="w-4 shrink-0 text-[11px] font-bold text-ink-muted-light tabular-nums dark:text-ink-muted-dark">
                {index + 1}
              </span>
              <Avatar src={entry.maker.avatarUrl} name={entry.maker.name} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold text-ink-light dark:text-ink-dark">
                  {entry.maker.name}
                </span>
                <span className="block truncate text-[11px] text-ink-muted-light dark:text-ink-muted-dark">
                  {formatProductCount(entry.productCount)} ·{' '}
                  {formatCompactNumber(entry.totalUpvotes)} upvotes
                </span>
              </span>
              {entry.bestProduct ? (
                <Link
                  href={`/posts/${entry.bestProduct.slug}`}
                  aria-label={`Open ${entry.bestProduct.name}`}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-ink-muted-light transition-colors duration-150 hover:bg-gray-100 hover:text-brand-orange dark:hover:bg-gray-800"
                >
                  <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border border-brand-orange/25 bg-brand-soft p-4 dark:border-brand-orange/30 dark:bg-brand-orange/10">
        <h2 className="flex items-center gap-2 text-sm font-bold text-ink-light dark:text-ink-dark">
          <Rocket aria-hidden="true" className="h-4 w-4 text-brand-orange" />
          Launch your product
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-ink-muted-light dark:text-ink-muted-dark">
          Share what you built with the community. Launches are ranked by upvotes and
          discussion, and every launch gets its own daily leaderboard slot.
        </p>
        <Button
          variant="primary"
          size="md"
          fullWidth
          className="mt-3"
          iconLeft={<Rocket aria-hidden="true" className="h-4 w-4" />}
          onClick={() => {
            window.location.assign('/submit');
          }}
        >
          Start a launch
        </Button>
      </section>

      <section className="rounded-xl border border-border-light bg-surface-light p-4 dark:border-border-dark dark:bg-surface-dark">
        <h2 className="flex items-center gap-2 text-xs font-bold tracking-wide text-ink-light uppercase dark:text-ink-dark">
          <Flame aria-hidden="true" className="h-4 w-4 text-brand-orange" />
          Daily digest
        </h2>

        {isSubscribed ? (
          <p className="mt-3 flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-300">
            <Check aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              Saved on this device. The digest address is stored locally — this demo has no
              mail server.
            </span>
          </p>
        ) : (
          <form onSubmit={handleSubscribe} className="mt-3 flex flex-col gap-2">
            <Input
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (emailError) setEmailError(null);
              }}
              placeholder="you@example.com"
              aria-label="Email address for the daily digest"
              error={emailError}
              size="sm"
            />
            <Button type="submit" variant="secondary" size="md" fullWidth>
              Get the digest
            </Button>
            <p className="text-[11px] text-ink-muted-light dark:text-ink-muted-dark">
              Stored locally on this device only.
            </p>
          </form>
        )}
      </section>
    </aside>
  );
}
