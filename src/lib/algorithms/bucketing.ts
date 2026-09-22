/**
 * Daily bucketing for the master feed.
 *
 * Products are grouped by the UTC calendar day of their `featuredAt` launch
 * timestamp — the same key space the seed data and the storage indexes use — so
 * "Today", "Yesterday" and historic days stay stable across timezones.
 */

import type { Product, TimeWindow } from '@/types';
import { compareProductsByRank } from './ranking';

export interface ProductDateGroup {
  /** Human label: "Today", "Yesterday" or "Monday, March 4". */
  label: string;
  /** UTC calendar day key in `YYYY-MM-DD` form. */
  dateKey: string;
  products: Product[];
}

export type ProductComparator = (a: Product, b: Product) => number;

const MS_PER_DAY = 86_400_000;

export const TIME_WINDOW_LABELS: Readonly<Record<TimeWindow, string>> = {
  today: 'Today',
  yesterday: 'Yesterday',
  week: 'Past week',
  month: 'Past month',
  all: 'All time',
};

/** UTC calendar day key (`YYYY-MM-DD`) for a timestamp. Returns `null` when unparseable. */
export function toUtcDateKey(value: string | Date | number): string | null {
  const parsed = value instanceof Date ? value.getTime() : new Date(value).getTime();
  if (!Number.isFinite(parsed)) return null;
  return new Date(parsed).toISOString().slice(0, 10);
}

export function shiftUtcDateKey(dateKey: string, days: number): string {
  const parsed = Date.parse(`${dateKey}T00:00:00.000Z`);
  if (!Number.isFinite(parsed)) return dateKey;
  return new Date(parsed + days * MS_PER_DAY).toISOString().slice(0, 10);
}

/** "Today" / "Yesterday" / "Monday, March 4" for a UTC day key. */
export function getDateGroupLabel(dateKey: string, now: Date = new Date()): string {
  const todayKey = toUtcDateKey(now);
  if (!todayKey) return dateKey;

  if (dateKey === todayKey) return 'Today';

  const yesterdayKey = shiftUtcDateKey(todayKey, -1);
  if (dateKey === yesterdayKey) return 'Yesterday';

  const parsed = Date.parse(`${dateKey}T00:00:00.000Z`);
  if (!Number.isFinite(parsed)) return dateKey;

  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(parsed));
}

/** Lower bound (epoch ms) of a time window. `null` means "no lower bound". */
export function getTimeWindowStart(
  timeWindow: TimeWindow,
  now: Date = new Date(),
): number | null {
  const todayKey = toUtcDateKey(now);
  if (!todayKey) return null;

  const todayStart = Date.parse(`${todayKey}T00:00:00.000Z`);

  switch (timeWindow) {
    case 'today':
      return todayStart;
    case 'yesterday':
      return todayStart - MS_PER_DAY;
    case 'week':
      return todayStart - 6 * MS_PER_DAY;
    case 'month':
      return todayStart - 29 * MS_PER_DAY;
    case 'all':
      return null;
    default:
      return null;
  }
}

export function isWithinTimeWindow(
  featuredAt: string,
  timeWindow: TimeWindow,
  now: Date = new Date(),
): boolean {
  if (timeWindow === 'all') return true;

  const launchTime = Date.parse(featuredAt);
  if (!Number.isFinite(launchTime)) return false;

  const launchKey = toUtcDateKey(launchTime);
  const todayKey = toUtcDateKey(now);
  if (!launchKey || !todayKey) return false;

  // Day windows compare calendar keys so they line up exactly with the feed buckets.
  if (timeWindow === 'today') return launchKey === todayKey;
  if (timeWindow === 'yesterday') return launchKey === shiftUtcDateKey(todayKey, -1);

  const start = getTimeWindowStart(timeWindow, now);
  return start === null || launchTime >= start;
}

export function filterProductsByTimeWindow(
  products: readonly Product[],
  timeWindow: TimeWindow,
  now: Date = new Date(),
): Product[] {
  return products.filter((product) => isWithinTimeWindow(product.featuredAt, timeWindow, now));
}

/**
 * Groups products into descending daily buckets, sorting inside each bucket
 * with the supplied comparator (gravity ranking by default).
 */
export function bucketProductsByDate(
  products: readonly Product[],
  comparator: ProductComparator = compareProductsByRank,
  now: Date = new Date(),
): ProductDateGroup[] {
  const groups = new Map<string, Product[]>();

  products.forEach((product) => {
    const dateKey = toUtcDateKey(product.featuredAt);
    if (!dateKey) return;

    const bucket = groups.get(dateKey);
    if (bucket) bucket.push(product);
    else groups.set(dateKey, [product]);
  });

  return Array.from(groups.keys())
    .sort((a, b) => b.localeCompare(a))
    .map((dateKey) => ({
      label: getDateGroupLabel(dateKey, now),
      dateKey,
      products: [...(groups.get(dateKey) ?? [])].sort(comparator),
    }));
}
