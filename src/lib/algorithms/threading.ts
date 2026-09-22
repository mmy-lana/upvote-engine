/**
 * Flat comment list → nested discussion tree.
 *
 * Comments are persisted as a flat array with a `parentId` pointer. This module
 * resolves them into a recursive structure in O(N) using two passes plus a
 * reachability sweep that guarantees no comment is ever dropped by corrupt or
 * orphaned parent links.
 */

import type { Comment, ID, ThreadedComment, User } from '@/types';

export const ANONYMOUS_AVATAR_URL =
  'https://api.dicebear.com/9.x/initials/png?seed=anonymous&size=256';

export type CommentComparator = (a: ThreadedComment, b: ThreadedComment) => number;

/** Chronological order, earliest first — the classic discussion flow. */
export const chronologicalCommentComparator: CommentComparator = (a, b) => {
  const delta = Date.parse(a.createdAt) - Date.parse(b.createdAt);
  if (Number.isFinite(delta) && delta !== 0) return delta;
  return a.id.localeCompare(b.id);
};

/** Most upvoted first, with chronological order as the tie-breaker. */
export const topCommentComparator: CommentComparator = (a, b) => {
  if (a.upvoteCount !== b.upvoteCount) return b.upvoteCount - a.upvoteCount;
  return chronologicalCommentComparator(a, b);
};

/** Placeholder profile used when a comment references a user that is not in the store. */
export function createFallbackUser(userId: ID, createdAt?: string): User {
  return {
    id: userId,
    username: 'anonymous',
    name: 'Anonymous User',
    avatarUrl: ANONYMOUS_AVATAR_URL,
    headline: 'Community member',
    isMaker: false,
    createdAt: createdAt ?? new Date().toISOString(),
  };
}

function sortRecursively(
  nodes: ThreadedComment[],
  comparator: CommentComparator,
  visited: Set<ID> = new Set(),
): void {
  nodes.sort(comparator);
  nodes.forEach((node) => {
    if (visited.has(node.id)) {
      node.replies = [];
      return;
    }
    visited.add(node.id);
    if (node.replies.length > 0) {
      sortRecursively(node.replies, comparator, visited);
    }
  });
}

export function buildCommentTree(
  rawComments: readonly Comment[],
  users: ReadonlyMap<ID, User>,
  userUpvotedCommentIds: ReadonlySet<ID>,
  comparator: CommentComparator = chronologicalCommentComparator,
): ThreadedComment[] {
  const commentMap = new Map<ID, ThreadedComment>();
  const parentById = new Map<ID, ThreadedComment>();
  const rootComments: ThreadedComment[] = [];

  // Pass 1 — materialize every node and bind its author.
  rawComments.forEach((comment) => {
    commentMap.set(comment.id, {
      ...comment,
      author: users.get(comment.userId) ?? createFallbackUser(comment.userId, comment.createdAt),
      replies: [],
      userHasUpvoted: userUpvotedCommentIds.has(comment.id),
    });
  });

  // Pass 2 — link children to parents; self-references and dangling parents become roots.
  rawComments.forEach((comment) => {
    const current = commentMap.get(comment.id);
    if (!current) return;

    const parent = comment.parentId && comment.parentId !== comment.id
      ? commentMap.get(comment.parentId)
      : undefined;

    if (parent) {
      parent.replies.push(current);
      parentById.set(current.id, parent);
    } else {
      rootComments.push(current);
    }
  });

  // Pass 3 — promote nodes that are unreachable from any root (parent cycles) and
  // detach them from their former parent, so a malformed link can neither hide a
  // comment nor leave a self-referencing cycle in the tree.
  const reachable = new Set<ID>();
  const markReachable = (nodes: readonly ThreadedComment[]): void => {
    nodes.forEach((node) => {
      if (reachable.has(node.id)) return;
      reachable.add(node.id);
      markReachable(node.replies);
    });
  };
  markReachable(rootComments);

  if (reachable.size !== commentMap.size) {
    commentMap.forEach((node) => {
      if (reachable.has(node.id)) return;

      const formerParent = parentById.get(node.id);
      if (formerParent) {
        formerParent.replies = formerParent.replies.filter((reply) => reply.id !== node.id);
      }

      rootComments.push(node);
    });
  }

  sortRecursively(rootComments, comparator);
  return rootComments;
}

/** Depth-first flattening, useful for counts and search across a thread. */
export function flattenCommentTree(nodes: readonly ThreadedComment[]): ThreadedComment[] {
  const flattened: ThreadedComment[] = [];
  const walk = (current: readonly ThreadedComment[]): void => {
    current.forEach((node) => {
      flattened.push(node);
      if (node.replies.length > 0) walk(node.replies);
    });
  };
  walk(nodes);
  return flattened;
}

export function countThreadNodes(nodes: readonly ThreadedComment[]): number {
  return flattenCommentTree(nodes).length;
}

/** Every descendant id of a node, excluding the node itself. */
export function getCommentDescendantIds(
  nodes: readonly ThreadedComment[],
  commentId: ID,
): ID[] {
  const findNode = (
    current: readonly ThreadedComment[],
  ): ThreadedComment | undefined => {
    for (const node of current) {
      if (node.id === commentId) return node;
      const nested = findNode(node.replies);
      if (nested) return nested;
    }
    return undefined;
  };

  const target = findNode(nodes);
  if (!target) return [];

  return flattenCommentTree(target.replies).map((node) => node.id);
}

/** Maximum nesting depth of a thread (a single root with no replies is depth 1). */
export function getThreadDepth(nodes: readonly ThreadedComment[]): number {
  if (nodes.length === 0) return 0;
  return nodes.reduce((depth, node) => {
    const nested = node.replies.length > 0 ? getThreadDepth(node.replies) : 0;
    return Math.max(depth, nested + 1);
  }, 0);
}
