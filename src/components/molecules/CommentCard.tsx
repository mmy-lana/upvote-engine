'use client';

import * as React from 'react';
import { ChevronUp, CornerDownRight } from 'lucide-react';
import type { ID, ThreadedComment, User } from '@/types';
import { Avatar } from '@/components/atoms/Avatar';
import { Badge } from '@/components/atoms/Badge';
import { Button } from '@/components/atoms/Button';
import { Textarea } from '@/components/atoms/Textarea';
import { formatRelativeTime } from '@/lib/utils/formatting';
import { COMMENT_BODY_MAX_LENGTH, isValidHttpUrl, validateCommentBody } from '@/lib/utils/validators';

export interface CommentCardProps {
  comment: ThreadedComment;
  /** True when the author launched the product under discussion. */
  isProductMaker?: boolean;
  onUpvote: (commentId: ID) => void;
  /** Persists a reply; a rejected promise surfaces inline in the composer. */
  onReply: (parentId: ID, body: string) => Promise<void>;
  isUpvotePending?: boolean;
  /** Viewer profile, used for the composer avatar. */
  currentUser?: User | null;
  /** Nesting level, 0 for root comments. Drives reply indentation. */
  depth?: number;
  /** Rendered nested replies. */
  children?: React.ReactNode;
  className?: string;
}

/** Indentation stops deepening past this level so mobile threads stay readable. */
const MAX_VISUAL_DEPTH = 3;

const INLINE_TOKEN_PATTERN =
  /(\*\*[^*\n]+\*\*|`[^`\n]+`|\*[^*\n]+\*|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/g;

const LINK_PATTERN = /^\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)$/;

/**
 * Renders the supported inline markdown subset — bold, italics, inline code and
 * https links — as React nodes. Nothing is ever injected as raw HTML, and
 * non-http schemes fall through as plain text.
 */
export function renderCommentBody(body: string): React.ReactNode[] {
  return body.split(INLINE_TOKEN_PATTERN).map((token, index) => {
    if (token.length === 0) return null;

    const linkMatch = LINK_PATTERN.exec(token);
    if (linkMatch) {
      const url = linkMatch[2];
      if (isValidHttpUrl(url)) {
        return (
          <a
            key={`link-${index}`}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-brand-orange underline decoration-brand-orange/40 underline-offset-2 hover:decoration-brand-orange"
          >
            {linkMatch[1]}
          </a>
        );
      }
      return <React.Fragment key={`text-${index}`}>{token}</React.Fragment>;
    }

    if (token.startsWith('**') && token.endsWith('**')) {
      return (
        <strong key={`bold-${index}`} className="font-semibold">
          {token.slice(2, -2)}
        </strong>
      );
    }

    if (token.startsWith('`') && token.endsWith('`')) {
      return (
        <code
          key={`code-${index}`}
          className="rounded bg-gray-100 px-1 py-0.5 font-mono text-[0.85em] text-ink-light dark:bg-gray-800 dark:text-ink-dark"
        >
          {token.slice(1, -1)}
        </code>
      );
    }

    if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      return <em key={`italic-${index}`}>{token.slice(1, -1)}</em>;
    }

    return <React.Fragment key={`text-${index}`}>{token}</React.Fragment>;
  });
}

export function CommentCard({
  comment,
  isProductMaker = false,
  onUpvote,
  onReply,
  isUpvotePending = false,
  currentUser = null,
  depth = 0,
  children,
  className = '',
}: CommentCardProps): React.ReactElement {
  const [isReplying, setIsReplying] = React.useState(false);
  const [draft, setDraft] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const composerRef = React.useRef<HTMLTextAreaElement | null>(null);

  const openComposer = (): void => {
    setIsReplying(true);
    setError(null);
    window.setTimeout(() => composerRef.current?.focus(), 0);
  };

  const closeComposer = (): void => {
    setIsReplying(false);
    setDraft('');
    setError(null);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();

    const validation = validateCommentBody(draft);
    if (!validation.isValid) {
      setError(validation.errors.body ?? 'This reply cannot be posted.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await onReply(comment.id, draft.trim());
      setDraft('');
      setIsReplying(false);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'The reply could not be saved. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasReplies = React.Children.count(children) > 0;
  const replyIndent =
    depth < MAX_VISUAL_DEPTH
      ? 'mt-3 flex flex-col gap-4 border-l-2 border-border-light pl-3 dark:border-border-dark'
      : 'mt-3 flex flex-col gap-4';

  return (
    <article
      className={['flex gap-3', className].filter(Boolean).join(' ')}
      aria-label={`Comment by ${comment.author.name}`}
    >
      <Avatar src={comment.author.avatarUrl} name={comment.author.name} size="md" />

      <div className="min-w-0 flex-1">
        <header className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-ink-light dark:text-ink-dark">
            {comment.author.name}
          </span>
          {isProductMaker ? (
            <Badge variant="maker" size="sm">
              Maker
            </Badge>
          ) : null}
          <span aria-hidden="true" className="text-gray-400">
            ·
          </span>
          <time
            dateTime={comment.createdAt}
            className="text-xs text-ink-muted-light dark:text-ink-muted-dark"
          >
            {formatRelativeTime(comment.createdAt)}
          </time>
        </header>

        <p className="mt-1 text-sm leading-relaxed whitespace-pre-line text-ink-light dark:text-ink-dark">
          {renderCommentBody(comment.body)}
        </p>

        <footer className="mt-2 flex items-center gap-1">
          <button
            type="button"
            onClick={() => onUpvote(comment.id)}
            disabled={isUpvotePending}
            aria-pressed={comment.userHasUpvoted}
            aria-label={
              comment.userHasUpvoted
                ? `Remove your upvote from ${comment.author.name}'s comment`
                : `Upvote ${comment.author.name}'s comment`
            }
            className={[
              'inline-flex h-11 items-center gap-1 rounded-md px-2.5 text-xs font-semibold transition-colors duration-150 disabled:opacity-60 sm:h-8 sm:px-2',
              comment.userHasUpvoted
                ? 'bg-brand-orange/10 text-brand-orange'
                : 'text-ink-muted-light hover:bg-gray-100 hover:text-ink-light dark:text-ink-muted-dark dark:hover:bg-gray-800 dark:hover:text-ink-dark',
            ].join(' ')}
          >
            <ChevronUp aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={3} />
            <span className="tabular-nums">{comment.upvoteCount}</span>
          </button>

          <button
            type="button"
            onClick={() => (isReplying ? closeComposer() : openComposer())}
            aria-expanded={isReplying}
            className="inline-flex h-11 items-center gap-1 rounded-md px-2.5 text-xs font-semibold text-ink-muted-light transition-colors duration-150 hover:bg-gray-100 hover:text-ink-light sm:h-8 sm:px-2 dark:text-ink-muted-dark dark:hover:bg-gray-800 dark:hover:text-ink-dark"
          >
            <CornerDownRight aria-hidden="true" className="h-3.5 w-3.5" />
            {isReplying ? 'Cancel' : 'Reply'}
          </button>
        </footer>

        {isReplying ? (
          <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-2">
            <div className="flex items-start gap-2">
              {currentUser ? (
                <Avatar
                  src={currentUser.avatarUrl}
                  name={currentUser.name}
                  size="sm"
                  className="mt-1"
                />
              ) : null}
              <Textarea
                ref={composerRef}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                size="sm"
                rows={3}
                autoResize
                maxRows={8}
                maxLength={COMMENT_BODY_MAX_LENGTH}
                showCounter
                error={error}
                placeholder={`Reply to ${comment.author.name}…`}
                aria-label={`Reply to ${comment.author.name}`}
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button variant="ghost" size="md" onClick={closeComposer} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="md" isLoading={isSubmitting}>
                Post reply
              </Button>
            </div>
          </form>
        ) : null}

        {hasReplies ? <div className={replyIndent}>{children}</div> : null}
      </div>
    </article>
  );
}
