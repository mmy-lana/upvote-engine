'use client';

import * as React from 'react';
import type { Comment, ID, ThreadedComment, User } from '@/types';
import { dbClient } from '@/lib/db/idb-client';
import {
  createComment,
  getCommentsForProduct,
  getCurrentUser,
  getUpvotedCommentIds,
  getUsersMap,
  toggleCommentUpvoteInStorage,
} from '@/lib/db/repository';
import { buildCommentTree } from '@/lib/algorithms/threading';
import { validateCommentBody } from '@/lib/utils/validators';

export interface UseCommentsOptions {
  productId: ID;
  /** Makers of the product being discussed — their comments get the Maker badge. */
  makerIds?: readonly ID[];
  initialComments?: readonly Comment[];
  initialUsers?: ReadonlyMap<ID, User>;
  initialUpvotedCommentIds?: readonly ID[];
  subscribeToStorage?: boolean;
}

export interface UseCommentsResult {
  /** Root comments with nested replies, chronologically ordered. */
  tree: ThreadedComment[];
  comments: Comment[];
  users: ReadonlyMap<ID, User>;
  currentUser: User | null;
  upvotedCommentIds: ReadonlySet<ID>;
  totalCount: number;
  isLoading: boolean;
  isSubmitting: boolean;
  error: string | null;
  clearError: () => void;
  /** Posts a root comment or a nested reply; rejects with a user-facing message. */
  addComment: (body: string, parentId?: ID | null) => Promise<void>;
  toggleCommentUpvote: (commentId: ID) => void;
  isUpvotePending: (commentId: ID) => boolean;
  /** True when the author launched this product. */
  isProductMaker: (comment: Comment | ThreadedComment) => boolean;
  refresh: () => Promise<void>;
}

let optimisticSequence = 0;

/**
 * Discussion state: loads a product's flat comment list, resolves it into a
 * tree, and keeps optimistic replies and comment votes in sync with storage.
 */
export function useComments({
  productId,
  makerIds,
  initialComments,
  initialUsers,
  initialUpvotedCommentIds,
  subscribeToStorage = true,
}: UseCommentsOptions): UseCommentsResult {
  const [comments, setComments] = React.useState<Comment[]>(() => [...(initialComments ?? [])]);
  const [users, setUsers] = React.useState<ReadonlyMap<ID, User>>(
    () => initialUsers ?? new Map<ID, User>(),
  );
  const [upvotedCommentIds, setUpvotedCommentIds] = React.useState<ReadonlySet<ID>>(
    () => new Set(initialUpvotedCommentIds ?? []),
  );
  const [pendingVoteIds, setPendingVoteIds] = React.useState<ReadonlySet<ID>>(
    () => new Set(),
  );
  const [currentUser, setCurrentUser] = React.useState<User | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const pendingVoteRef = React.useRef<Set<ID>>(new Set());
  const pendingSubmissionsRef = React.useRef<number>(0);
  const upvotedRef = React.useRef<ReadonlySet<ID>>(
    new Set(initialUpvotedCommentIds ?? []),
  );
  const needsReloadRef = React.useRef(false);
  const isMountedRef = React.useRef(true);

  React.useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const commitUpvoted = React.useCallback((next: Set<ID>): void => {
    upvotedRef.current = next;
    setUpvotedCommentIds(next);
  }, []);

  const refresh = React.useCallback(async (): Promise<void> => {
    try {
      const viewer = await getCurrentUser();
      const [nextComments, nextUsers, nextUpvoted] = await Promise.all([
        getCommentsForProduct(productId),
        getUsersMap(),
        getUpvotedCommentIds(viewer.id),
      ]);

      if (!isMountedRef.current) return;

      setComments(nextComments);
      setUsers(nextUsers);
      commitUpvoted(new Set(nextUpvoted));
      setCurrentUser(viewer);
      setError(null);
    } catch (readError) {
      if (!isMountedRef.current) return;
      setError(
        readError instanceof Error
          ? readError.message
          : 'The discussion could not be loaded from local storage.',
      );
    } finally {
      if (isMountedRef.current) setIsLoading(false);
    }
  }, [commitUpvoted, productId]);

  React.useEffect(() => {
    void refresh();
  }, [refresh]);

  React.useEffect(() => {
    if (!subscribeToStorage) return undefined;

    return dbClient.subscribe(() => {
      if (pendingVoteRef.current.size > 0 || pendingSubmissionsRef.current > 0) {
        needsReloadRef.current = true;
        return;
      }
      void refresh();
    });
  }, [refresh, subscribeToStorage]);

  const addComment = React.useCallback(
    async (body: string, parentId: ID | null = null): Promise<void> => {
      if (isSubmitting) return;

      const validation = validateCommentBody(body);
      if (!validation.isValid) {
        throw new Error(validation.errors.body ?? 'This comment cannot be posted.');
      }

      const trimmed = body.trim();
      const now = new Date().toISOString();
      optimisticSequence += 1;
      const optimisticId = `pending_cmt_${optimisticSequence}`;

      // Resolve the authoritative session user before rendering the optimistic node
      // to eliminate identity flashes and temporary placeholder fallback values.
      const author = currentUser ?? (await getCurrentUser());

      // Render immediately; the persisted record replaces this placeholder.
      const optimisticComment: Comment = {
        id: optimisticId,
        productId,
        userId: author.id,
        parentId,
        body: trimmed,
        upvoteCount: 0,
        createdAt: now,
        updatedAt: now,
      };

      setComments((previous) => [...previous, optimisticComment]);
      setIsSubmitting(true);
      pendingSubmissionsRef.current += 1;
      setError(null);

      try {
        const persisted = await createComment({
          productId,
          userId: optimisticComment.userId,
          parentId,
          body: trimmed,
        });

        if (!isMountedRef.current) return;
        setComments((previous) =>
          previous.map((comment) => (comment.id === optimisticId ? persisted : comment)),
        );
      } catch (submitError) {
        if (isMountedRef.current) {
          setComments((previous) =>
            previous.filter((comment) => comment.id !== optimisticId),
          );
          setError(
            submitError instanceof Error
              ? submitError.message
              : 'The comment could not be saved. Please try again.',
          );
        }
        throw submitError instanceof Error
          ? submitError
          : new Error('The comment could not be saved. Please try again.');
      } finally {
        pendingSubmissionsRef.current = Math.max(0, pendingSubmissionsRef.current - 1);
        if (isMountedRef.current) setIsSubmitting(false);

        if (needsReloadRef.current && pendingSubmissionsRef.current === 0 && pendingVoteRef.current.size === 0) {
          needsReloadRef.current = false;
          void refresh();
        }
      }
    },
    [currentUser, isSubmitting, productId],
  );

  const toggleCommentUpvote = React.useCallback(
    (commentId: ID): void => {
      if (pendingVoteRef.current.has(commentId)) return;

      const hadUpvoted = upvotedRef.current.has(commentId);
      const delta = hadUpvoted ? -1 : 1;

      pendingVoteRef.current.add(commentId);
      setPendingVoteIds(new Set(pendingVoteRef.current));

      const optimisticVotes = new Set(upvotedRef.current);
      if (hadUpvoted) optimisticVotes.delete(commentId);
      else optimisticVotes.add(commentId);
      commitUpvoted(optimisticVotes);

      setComments((previous) =>
        previous.map((comment) =>
          comment.id === commentId
            ? { ...comment, upvoteCount: Math.max(0, comment.upvoteCount + delta) }
            : comment,
        ),
      );

      void (async () => {
        try {
          const viewerId = currentUser?.id ?? (await getCurrentUser()).id;
          const result = await toggleCommentUpvoteInStorage(viewerId, commentId);
          if (!isMountedRef.current) return;

          const reconciled = new Set(upvotedRef.current);
          if (result.hasUpvoted) reconciled.add(commentId);
          else reconciled.delete(commentId);
          commitUpvoted(reconciled);

          setComments((previous) =>
            previous.map((comment) =>
              comment.id === commentId
                ? { ...comment, upvoteCount: result.newUpvoteCount }
                : comment,
            ),
          );
        } catch (mutationError) {
          if (!isMountedRef.current) return;

          const rolledBack = new Set(upvotedRef.current);
          if (hadUpvoted) rolledBack.add(commentId);
          else rolledBack.delete(commentId);
          commitUpvoted(rolledBack);

          // Restore the snapshot taken before the optimistic write instead of
          // subtracting a relative delta: a concurrent refresh may have already
          // replaced this counter, and a relative rollback would then drift.
          const preMutationComment = comments.find((comment) => comment.id === commentId);
          const originalCount = preMutationComment ? preMutationComment.upvoteCount : 0;

          setComments((previous) =>
            previous.map((comment) =>
              comment.id === commentId
                ? { ...comment, upvoteCount: originalCount }
                : comment,
            ),
          );

          setError(
            mutationError instanceof Error
              ? mutationError.message
              : 'Your vote could not be saved. Please try again.',
          );
        } finally {
          pendingVoteRef.current.delete(commentId);
          if (isMountedRef.current) setPendingVoteIds(new Set(pendingVoteRef.current));

          if (needsReloadRef.current && pendingVoteRef.current.size === 0) {
            needsReloadRef.current = false;
            void refresh();
          }
        }
      })();
    },
    // `comments` is a dependency on purpose: the rollback path reads the
    // pre-mutation counter from this closure, so a stale snapshot would restore
    // an outdated count after a failed vote.
    [comments, commitUpvoted, currentUser, refresh],
  );

  const tree = React.useMemo(
    () => buildCommentTree(comments, users, upvotedCommentIds),
    [comments, upvotedCommentIds, users],
  );

  const makerIdSet = React.useMemo(() => new Set(makerIds ?? []), [makerIds]);

  const isProductMaker = React.useCallback(
    (comment: Comment | ThreadedComment): boolean => makerIdSet.has(comment.userId),
    [makerIdSet],
  );

  const isUpvotePending = React.useCallback(
    (commentId: ID): boolean => pendingVoteIds.has(commentId),
    [pendingVoteIds],
  );

  const clearError = React.useCallback((): void => setError(null), []);

  return {
    tree,
    comments,
    users,
    currentUser,
    upvotedCommentIds,
    totalCount: comments.length,
    isLoading,
    isSubmitting,
    error,
    clearError,
    addComment,
    toggleCommentUpvote,
    isUpvotePending,
    isProductMaker,
    refresh,
  };
}
