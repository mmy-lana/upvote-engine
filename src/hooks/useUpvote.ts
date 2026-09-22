'use client';

import * as React from 'react';
import type { ID, Product } from '@/types';
import { dbClient } from '@/lib/db/idb-client';
import { getStorageSnapshot, toggleUpvoteInStorage } from '@/lib/db/repository';
import { CURRENT_USER_ID } from '@/lib/db/seed-data';

export interface UseUpvoteOptions {
  /** Pre-hydrated products (server render, cached feed) to avoid an empty first paint. */
  initialProducts?: readonly Product[];
  initialUpvotedIds?: readonly ID[];
  currentUserId?: ID;
  /** Set to false to detach from storage change notifications. */
  subscribeToStorage?: boolean;
}

export interface UseUpvoteResult {
  products: Product[];
  upvotedIds: ReadonlySet<ID>;
  currentUserId: ID;
  /** False until the first storage read resolves. */
  isReady: boolean;
  error: string | null;
  clearError: () => void;
  /** Fire-and-forget toggle, safe to pass straight to an onClick handler. */
  toggleUpvote: (productId: ID) => void;
  /** True while this product's mutation is in flight (guards against spam clicks). */
  isPending: (productId: ID) => boolean;
  /** Re-reads the authoritative state from storage. */
  refresh: () => Promise<void>;
}

/**
 * Optimistic upvote engine.
 *
 * The UI flips instantly, the mutation commits atomically to IndexedDB, and the
 * rendered state is reconciled with the authoritative counter the storage
 * transaction returns. A failed write rolls back both the counter and the vote
 * flag and surfaces a message.
 */
export function useUpvote(options: UseUpvoteOptions = {}): UseUpvoteResult {
  const {
    initialProducts,
    initialUpvotedIds,
    currentUserId: initialCurrentUserId = CURRENT_USER_ID,
    subscribeToStorage = true,
  } = options;

  const [products, setProducts] = React.useState<Product[]>(() => [
    ...(initialProducts ?? []),
  ]);
  const [upvotedIds, setUpvotedIds] = React.useState<ReadonlySet<ID>>(
    () => new Set(initialUpvotedIds ?? []),
  );
  const [pendingIds, setPendingIds] = React.useState<ReadonlySet<ID>>(() => new Set());
  const [currentUserId, setCurrentUserId] = React.useState<ID>(initialCurrentUserId);
  const [isReady, setIsReady] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const pendingRef = React.useRef<Set<ID>>(new Set());
  const upvotedRef = React.useRef<ReadonlySet<ID>>(new Set(initialUpvotedIds ?? []));
  const currentUserIdRef = React.useRef<ID>(initialCurrentUserId);
  const needsReloadRef = React.useRef(false);
  const isMountedRef = React.useRef(true);

  React.useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const commitVotedIds = React.useCallback((next: Set<ID>): void => {
    upvotedRef.current = next;
    setUpvotedIds(next);
  }, []);

  const refresh = React.useCallback(async (): Promise<void> => {
    try {
      const snapshot = await getStorageSnapshot();
      if (!isMountedRef.current) return;

      currentUserIdRef.current = snapshot.currentUser.id;
      setCurrentUserId(snapshot.currentUser.id);
      setProducts(snapshot.products);
      commitVotedIds(new Set(snapshot.upvotedProductIds));
      setError(null);
    } catch (readError) {
      if (!isMountedRef.current) return;
      setError(
        readError instanceof Error
          ? readError.message
          : 'Local storage could not be read. Reload the page to try again.',
      );
    } finally {
      if (isMountedRef.current) setIsReady(true);
    }
  }, [commitVotedIds]);

  React.useEffect(() => {
    void refresh();
  }, [refresh]);

  // Another view (feed vs. detail modal vs. another tab) mutated storage.
  React.useEffect(() => {
    if (!subscribeToStorage) return undefined;

    return dbClient.subscribe(() => {
      if (pendingRef.current.size > 0) {
        needsReloadRef.current = true;
        return;
      }
      void refresh();
    });
  }, [refresh, subscribeToStorage]);

  const toggleUpvote = React.useCallback(
    (productId: ID): void => {
      if (pendingRef.current.has(productId)) return;

      // Resolve the target before mutating anything: if the product is not in the
      // active list there is nothing to snapshot, and a rollback would have
      // rewritten its counter from a fabricated zero.
      const targetProduct = products.find((product) => product.id === productId);
      if (!targetProduct) return;

      // Snapshot the counter as it stands before the optimistic write, so a
      // failed mutation restores an authoritative value instead of subtracting a
      // relative delta from whatever the counter has become in the meantime.
      const originalCount = targetProduct.upvoteCount;

      const hadUpvoted = upvotedRef.current.has(productId);
      const delta = hadUpvoted ? -1 : 1;

      pendingRef.current.add(productId);
      setPendingIds(new Set(pendingRef.current));

      // 1. Optimistic update.
      const optimisticVotes = new Set(upvotedRef.current);
      if (hadUpvoted) optimisticVotes.delete(productId);
      else optimisticVotes.add(productId);
      commitVotedIds(optimisticVotes);

      setProducts((previous) =>
        previous.map((product) =>
          product.id === productId
            ? { ...product, upvoteCount: Math.max(0, product.upvoteCount + delta) }
            : product,
        ),
      );

      void (async () => {
        try {
          // 2. Atomic commit: vote record + counter in one transaction.
          const result = await toggleUpvoteInStorage(currentUserIdRef.current, productId);
          if (!isMountedRef.current) return;

          const reconciledVotes = new Set(upvotedRef.current);
          if (result.hasUpvoted) reconciledVotes.add(productId);
          else reconciledVotes.delete(productId);
          commitVotedIds(reconciledVotes);

          setProducts((previous) =>
            previous.map((product) =>
              product.id === productId
                ? { ...product, upvoteCount: result.newUpvoteCount }
                : product,
            ),
          );
          setError(null);
        } catch (mutationError) {
          if (!isMountedRef.current) return;

          // 3. Rollback to the pre-mutation snapshot.
          const rolledBackVotes = new Set(upvotedRef.current);
          if (hadUpvoted) rolledBackVotes.add(productId);
          else rolledBackVotes.delete(productId);
          commitVotedIds(rolledBackVotes);

          setProducts((previous) =>
            previous.map((product) =>
              product.id === productId
                ? { ...product, upvoteCount: originalCount }
                : product,
            ),
          );

          setError(
            mutationError instanceof Error
              ? mutationError.message
              : 'Your upvote could not be saved. Please try again.',
          );
        } finally {
          pendingRef.current.delete(productId);
          if (isMountedRef.current) setPendingIds(new Set(pendingRef.current));

          if (needsReloadRef.current && pendingRef.current.size === 0) {
            needsReloadRef.current = false;
            void refresh();
          }
        }
      })();
    },
    // `products` is a dependency on purpose: the rollback path reads the
    // pre-mutation counter from this closure, so a stale snapshot would restore
    // an outdated count after a failed upvote.
    [commitVotedIds, products, refresh],
  );

  const isPending = React.useCallback(
    (productId: ID): boolean => pendingIds.has(productId),
    [pendingIds],
  );

  const clearError = React.useCallback((): void => setError(null), []);

  return {
    products,
    upvotedIds,
    currentUserId,
    isReady,
    error,
    clearError,
    toggleUpvote,
    isPending,
    refresh,
  };
}
