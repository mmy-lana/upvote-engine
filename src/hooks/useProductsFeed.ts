'use client';

import * as React from 'react';
import type { FeedFilterState, Product, SortOption, TimeWindow, TopicCategory } from '@/types';
import {
  bucketProductsByDate,
  filterProductsByTimeWindow,
  type ProductComparator,
  type ProductDateGroup,
} from '@/lib/algorithms/bucketing';
import {
  DAILY_AGGREGATE_GRAVITY,
  DEFAULT_GRAVITY,
  assignDailyRanks,
  compareProductsByRank,
} from '@/lib/algorithms/ranking';

export interface UseProductsFeedOptions {
  products: readonly Product[];
  /** Rows revealed per "load more" step. */
  pageSize?: number;
  initialFilters?: Partial<FeedFilterState>;
}

export interface UseProductsFeedResult {
  filters: FeedFilterState;
  setTimeWindow: (timeWindow: TimeWindow) => void;
  setTopic: (topic: TopicCategory | 'all') => void;
  setSortBy: (sortBy: SortOption) => void;
  setSearchQuery: (query: string) => void;
  resetFilters: () => void;
  /** Filtered + sorted products, flattened in feed order. */
  rankedProducts: Product[];
  /** Products currently revealed after pagination. */
  visibleProducts: Product[];
  /** Date-bucketed view of the revealed products. */
  groups: ProductDateGroup[];
  /** Total matches after filtering (before pagination). */
  matchCount: number;
  visibleCount: number;
  hasMore: boolean;
  loadMore: () => void;
  /** True when the filters removed every product. */
  isEmpty: boolean;
  /** True when any filter deviates from the default state. */
  isFiltered: boolean;
  activeFilterCount: number;
  /** Launch counts per topic for the current time window, ignoring the topic filter. */
  topicCounts: Record<string, number>;
}

export const DEFAULT_FEED_FILTERS: FeedFilterState = {
  timeWindow: 'today',
  selectedTopic: 'all',
  sortBy: 'ranking',
  searchQuery: '',
};

function buildComparator(sortBy: SortOption, now: number = Date.now()): ProductComparator {
  switch (sortBy) {
    case 'upvotes':
      return (a, b) => b.upvoteCount - a.upvoteCount || b.commentCount - a.commentCount;
    case 'newest':
      return (a, b) =>
        Date.parse(b.featuredAt) - Date.parse(a.featuredAt) || a.name.localeCompare(b.name);
    case 'comments':
      return (a, b) => b.commentCount - a.commentCount || b.upvoteCount - a.upvoteCount;
    case 'ranking':
    default:
      return (a, b) => compareProductsByRank(a, b, DEFAULT_GRAVITY, now);
  }
}

function matchesSearch(product: Product, query: string): boolean {
  const tokens = query
    .toLowerCase()
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 0);

  if (tokens.length === 0) return true;

  // Stored records are not re-validated on read, so a corrupted `topics` field
  // must not be able to abort feed rendering through the search path.
  const productTopics = Array.isArray(product.topics) ? product.topics : [];
  const haystack = `${product.name} ${product.tagline} ${product.description} ${productTopics.join(' ')}`.toLowerCase();
  return tokens.every((token) => haystack.includes(token));
}

/**
 * Feed state machine: time window → topic → full-text search → sort → daily
 * bucketing → incremental reveal.
 */
export function useProductsFeed({
  products,
  pageSize = 8,
  initialFilters,
}: UseProductsFeedOptions): UseProductsFeedResult {
  const [filters, setFilters] = React.useState<FeedFilterState>(() => ({
    ...DEFAULT_FEED_FILTERS,
    ...initialFilters,
  }));
  const [visibleCount, setVisibleCount] = React.useState(pageSize);

  const inTimeWindow = React.useMemo(
    () => filterProductsByTimeWindow(products, filters.timeWindow),
    [filters.timeWindow, products],
  );

  const topicCounts = React.useMemo(() => {
    const counts: Record<string, number> = {};
    inTimeWindow.forEach((product) => {
      if (Array.isArray(product.topics)) {
        product.topics.forEach((topic) => {
          counts[topic] = (counts[topic] ?? 0) + 1;
        });
      }
    });
    return counts;
  }, [inTimeWindow]);

  const freezeTimestamp = React.useMemo(() => Date.now(), [filters.timeWindow, inTimeWindow]);

  const rankedProducts = React.useMemo(() => {
    // 1. Assign daily ranks across the full platform cohort prior to topic filtering.
    const rankedCohort = assignDailyRanks(inTimeWindow, DAILY_AGGREGATE_GRAVITY, freezeTimestamp);

    // 2. Filter the globally ranked cohort by topic and search criteria.
    const filtered = rankedCohort.filter((product) => {
      if (
        filters.selectedTopic !== 'all' &&
        (!Array.isArray(product.topics) || !product.topics.includes(filters.selectedTopic))
      ) {
        return false;
      }
      return matchesSearch(product, filters.searchQuery);
    });

    // 3. Sort using the frozen timestamp to guarantee transitivity and sort stability.
    const comparator = buildComparator(filters.sortBy, freezeTimestamp);
    return [...filtered].sort(comparator);
  }, [filters.searchQuery, filters.selectedTopic, filters.sortBy, freezeTimestamp, inTimeWindow]);

  // A new query, filter or sort resets the reveal window.
  React.useEffect(() => {
    setVisibleCount(pageSize);
  }, [filters, pageSize]);

  const visibleProducts = React.useMemo(
    () => rankedProducts.slice(0, visibleCount),
    [rankedProducts, visibleCount],
  );

  const groups = React.useMemo(
    () =>
      bucketProductsByDate(
        visibleProducts,
        buildComparator(filters.sortBy, freezeTimestamp),
        new Date(freezeTimestamp),
      ),
    [filters.sortBy, freezeTimestamp, visibleProducts],
  );

  const loadMore = React.useCallback((): void => {
    setVisibleCount((previous) => previous + pageSize);
  }, [pageSize]);

  const setTimeWindow = React.useCallback((timeWindow: TimeWindow): void => {
    setFilters((previous) => ({ ...previous, timeWindow }));
  }, []);

  const setTopic = React.useCallback((selectedTopic: TopicCategory | 'all'): void => {
    setFilters((previous) => ({ ...previous, selectedTopic }));
  }, []);

  const setSortBy = React.useCallback((sortBy: SortOption): void => {
    setFilters((previous) => ({ ...previous, sortBy }));
  }, []);

  const setSearchQuery = React.useCallback((searchQuery: string): void => {
    setFilters((previous) => ({ ...previous, searchQuery }));
  }, []);

  const resetFilters = React.useCallback((): void => {
    setFilters({ ...DEFAULT_FEED_FILTERS });
  }, []);

  const activeFilterCount =
    (filters.timeWindow === DEFAULT_FEED_FILTERS.timeWindow ? 0 : 1) +
    (filters.selectedTopic === 'all' ? 0 : 1) +
    (filters.sortBy === DEFAULT_FEED_FILTERS.sortBy ? 0 : 1) +
    (filters.searchQuery.trim().length > 0 ? 1 : 0);

  return {
    filters,
    setTimeWindow,
    setTopic,
    setSortBy,
    setSearchQuery,
    resetFilters,
    rankedProducts,
    visibleProducts,
    groups,
    matchCount: rankedProducts.length,
    visibleCount: visibleProducts.length,
    hasMore: visibleCount < rankedProducts.length,
    loadMore,
    isEmpty: rankedProducts.length === 0,
    isFiltered: activeFilterCount > 0,
    activeFilterCount,
    topicCounts,
  };
}
