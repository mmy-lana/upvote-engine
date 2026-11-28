'use client';

import * as React from 'react';
import { MessageSquare, X } from 'lucide-react';
import type { ID, ThreadedComment, User } from '@/types';
import { Button } from '@/components/atoms/Button';
import { Textarea } from '@/components/atoms/Textarea';
import { CommentThreadSkeleton } from '@/components/atoms/Skeleton';
import { CommentCard } from '@/components/molecules/CommentCard';
import { COMMENT_BODY_MAX_LENGTH, validateCommentBody } from '@/lib/utils/validators';
import { formatCommentCount } from '@/lib/utils/formatting';

export interface CommentTreeProps {
  tree: readonly ThreadedComment[];
  commentCount: number;
  currentUser: User | null;
  isLoading?: boolean;
  isSubmitting?: boolean;
  error?: string | null;
  onClearError?: () => void;
  /** Posts a root comment (parentId null) or a nested reply. */
  onReply: (parentId: ID | null, body: string) => Promise<void>;
  onUpvote: (commentId: ID) => void;
  isUpvotePending?: (commentId: ID) => boolean;
  /** True when the comment author launched this product. */
  isProductMaker: (comment: ThreadedComment) => boolean;
}

interface CommentNodeProps {
  comment: ThreadedComment;
  depth: number;
  currentUser: User | null;
  isProductMaker: (comment: ThreadedComment) => boolean;
  onReply: (parentId: ID | null, body: string) => Promise<void>;
  onUpvote: (commentId: ID) => void;
  isUpvotePending: (commentId: ID) => boolean;
}

function CommentNode({
  comment,
  depth,
  currentUser,
  isProductMaker,
  onReply,
  onUpvote,
  isUpvotePending,
}: CommentNodeProps): React.ReactElement {
  return (
    <CommentCard
      comment={comment}
      depth={depth}
      isProductMaker={isProductMaker(comment)}
      currentUser={currentUser}
      isUpvotePending={isUpvotePending(comment.id)}
      onUpvote={onUpvote}
      onReply={(parentId, body) => onReply(parentId, body)}
    >
      {comment.replies.map((reply) => (
        <CommentNode
          key={reply.id}
          comment={reply}
          depth={depth + 1}
          currentUser={currentUser}
          isProductMaker={isProductMaker}
          onReply={onReply}
          onUpvote={onUpvote}
          isUpvotePending={isUpvotePending}
        />
      ))}
    </CommentCard>
  );
}

export function CommentTree({
  tree,
  commentCount,
  currentUser,
  isLoading = false,
  isSubmitting = false,
  error = null,
  onClearError,
  onReply,
  onUpvote,
  isUpvotePending,
  isProductMaker,
}: CommentTreeProps): React.ReactElement {
  const [draft, setDraft] = React.useState('');
  const [composerError, setComposerError] = React.useState<string | null>(null);
  const [isPosting, setIsPosting] = React.useState(false);
  const composerRef = React.useRef<HTMLTextAreaElement | null>(null);

  const pendingCheck = isUpvotePending ?? (() => false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();

    const validation = validateCommentBody(draft);
    if (!validation.isValid) {
      setComposerError(validation.errors.body ?? 'This comment cannot be posted.');
      return;
    }

    setIsPosting(true);
    setComposerError(null);

    try {
      await onReply(null, draft.trim());
      setDraft('');
    } catch (submitError) {
      setComposerError(
        submitError instanceof Error
          ? submitError.message
          : 'The comment could not be saved. Please try again.',
      );
    } finally {
      setIsPosting(false);
    }
  };

  return (
    <section aria-labelledby="discussion-heading" className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <MessageSquare aria-hidden="true" className="h-4 w-4 text-ink-muted-light dark:text-ink-muted-dark" />
        <h2
          id="discussion-heading"
          className="text-sm font-bold text-ink-light dark:text-ink-dark"
        >
          Discussion
        </h2>
        <span className="text-xs text-ink-muted-light tabular-nums dark:text-ink-muted-dark">
          {formatCommentCount(commentCount)}
        </span>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300"
        >
          <p className="min-w-0 flex-1">{error}</p>
          {onClearError ? (
            <button
              type="button"
              onClick={onClearError}
              aria-label="Dismiss error"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded hover:bg-red-100 dark:hover:bg-red-500/20"
            >
              <X aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        <div className="flex items-start gap-2">
          {currentUser ? (
            <span
              aria-hidden="true"
              className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-orange text-xs font-bold text-white"
            >
              {currentUser.name
                .split(' ')
                .map((part) => part[0])
                .slice(0, 2)
                .join('')}
            </span>
          ) : null}

          <Textarea
            ref={composerRef}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              if (composerError) setComposerError(null);
            }}
            placeholder={
              currentUser
                ? `Share your thoughts on this launch, ${currentUser.name.split(' ')[0]}…`
                : 'Share your thoughts on this launch…'
            }
            aria-label="Write a comment"
            size="sm"
            rows={3}
            autoResize
            maxRows={10}
            maxLength={COMMENT_BODY_MAX_LENGTH}
            showCounter
            error={composerError}
          />
        </div>

        <div className="flex items-center justify-end">
          <Button
            type="submit"
            variant="primary"
            size="md"
            isLoading={isPosting || isSubmitting}
            disabled={draft.trim().length === 0}
          >
            Post comment
          </Button>
        </div>
      </form>

      {isLoading ? (
        <CommentThreadSkeleton count={3} />
      ) : tree.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-light bg-gray-50 px-4 py-8 text-center dark:border-border-dark dark:bg-gray-900/40">
          <p className="text-sm font-semibold text-ink-light dark:text-ink-dark">
            No comments yet
          </p>
          <p className="mt-1 text-xs text-ink-muted-light dark:text-ink-muted-dark">
            Be the first to ask the makers a question.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {tree.map((comment) => (
            <CommentNode
              key={comment.id}
              comment={comment}
              depth={0}
              currentUser={currentUser}
              isProductMaker={isProductMaker}
              onReply={onReply}
              onUpvote={onUpvote}
              isUpvotePending={pendingCheck}
            />
          ))}
        </div>
      )}
    </section>
  );
}
