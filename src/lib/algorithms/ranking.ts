/**
 * Gravity-decay ranking engine.
 *
 * Score = (U + 0.2 · C) / (T + 2)^G
 *
 * U = total upvotes, C = comment count, T = hours elapsed since launch,
 * G = gravity constant (1.6 for standard feeds, 1.2 for daily aggregates).
 * The +2 hour offset keeps brand new launches from dividing by zero while
 * still letting them outrank older, higher-vote products.
 */

import type { ID, Product } from '@/types';

export const DEFAULT_GRAVITY = 1.6;
export const DAILY_AGGREGATE_GRAVITY = 1.2;
export const COMMENT_ENGAGEMENT_WEIGHT = 0.2;
export const MIN_ELAPSED_HOURS = 2;

const MS_PER_HOUR = 3_600_000;

function normalizeGravity(gravity: number): number {
  return Number.isFinite(gravity) && gravity > 0 ? gravity : DEFAULT_GRAVITY;
}

function resolveElapsedHours(featuredAt: string, now: number): number | null {
  const launchTime = Date.parse(featuredAt);
  if (!Number.isFinite(launchTime)) return null;

  // Clamp at 0 so a future timestamp never produces a negative elapsed time.
  return Math.max(0, (now - launchTime) / MS_PER_HOUR);
}

export function calculateProductRankScore(
  upvotes: number,
  featuredAt: string,
  commentCount = 0,
  gravity: number = DEFAULT_GRAVITY,
  now: number = Date.now(),
): number {
  const elapsedHours = resolveElapsedHours(featuredAt, now);
  if (elapsedHours === null) return 0;

  const normalizedVotes = Number.isFinite(upvotes) ? Math.max(0, upvotes) : 0;
  const normalizedComments = Number.isFinite(commentCount) ? Math.max(0, commentCount) : 0;

  const engagementBonus = normalizedComments * COMMENT_ENGAGEMENT_WEIGHT;
  const denominator = Math.pow(elapsedHours + MIN_ELAPSED_HOURS, normalizeGravity(gravity));

  if (!Number.isFinite(denominator) || denominator <= 0) return 0;

  return (normalizedVotes + engagementBonus) / denominator;
}

/** Pre-computes the decay score for every product, keyed by product id. */
export function calculateRankScores(
  products: readonly Product[],
  gravity: number = DEFAULT_GRAVITY,
  now: number = Date.now(),
): Map<ID, number> {
  return products.reduce<Map<ID, number>>((scores, product) => {
    scores.set(
      product.id,
      calculateProductRankScore(
        product.upvoteCount,
        product.featuredAt,
        product.commentCount,
        gravity,
        now,
      ),
    );
    return scores;
  }, new Map());
}

/**
 * Orders products by decay score. Ties break on raw upvotes, then comments,
 * then launch time, then name so the feed order is fully deterministic.
 */
export function compareProductsByRank(
  a: Product,
  b: Product,
  gravity: number = DEFAULT_GRAVITY,
  now: number = Date.now(),
): number {
  const scoreA = calculateProductRankScore(
    a.upvoteCount,
    a.featuredAt,
    a.commentCount,
    gravity,
    now,
  );
  const scoreB = calculateProductRankScore(
    b.upvoteCount,
    b.featuredAt,
    b.commentCount,
    gravity,
    now,
  );

  if (scoreA !== scoreB) return scoreB - scoreA;
  if (a.upvoteCount !== b.upvoteCount) return b.upvoteCount - a.upvoteCount;
  if (a.commentCount !== b.commentCount) return b.commentCount - a.commentCount;

  const featuredDelta = Date.parse(b.featuredAt) - Date.parse(a.featuredAt);
  if (Number.isFinite(featuredDelta) && featuredDelta !== 0) return featuredDelta;

  return a.name.localeCompare(b.name);
}

export function sortProductsByRank(
  products: readonly Product[],
  gravity: number = DEFAULT_GRAVITY,
  now: number = Date.now(),
): Product[] {
  return [...products].sort((a, b) => compareProductsByRank(a, b, gravity, now));
}

/**
 * Assigns the 1-based `dailyRank` of every product inside its own launch day,
 * mirroring Product Hunt's per-day leaderboard.
 */
export function assignDailyRanks(
  products: readonly Product[],
  gravity: number = DAILY_AGGREGATE_GRAVITY,
  now: number = Date.now(),
): Product[] {
  const byDay = new Map<string, Product[]>();

  products.forEach((product) => {
    const parsed = Date.parse(product.featuredAt);
    const dayKey = Number.isFinite(parsed)
      ? new Date(parsed).toISOString().slice(0, 10)
      : 'unknown';
    const bucket = byDay.get(dayKey);
    if (bucket) bucket.push(product);
    else byDay.set(dayKey, [product]);
  });

  const ranked = new Map<ID, Product>();

  byDay.forEach((bucket) => {
    sortProductsByRank(bucket, gravity, now).forEach((product, index) => {
      ranked.set(product.id, { ...product, dailyRank: index + 1 });
    });
  });

  return products.map((product) => ranked.get(product.id) ?? { ...product });
}

/** Highest scoring products across the supplied set, ranked by decay score. */
export function getTrendingProducts(
  products: readonly Product[],
  limit = 5,
  gravity: number = DEFAULT_GRAVITY,
  now: number = Date.now(),
): Product[] {
  if (limit <= 0) return [];
  return sortProductsByRank(products, gravity, now).slice(0, limit);
}
