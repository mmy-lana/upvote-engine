'use client';

import * as React from 'react';
import { ExternalLink } from 'lucide-react';
import type { User } from '@/types';
import { Avatar } from '@/components/atoms/Avatar';
import { isValidHttpUrl } from '@/lib/utils/validators';

export interface MakerBadgeProps {
  maker: User;
  /** Reveals the marketing popover on hover, focus and keyboard focus. */
  withPopover?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Twitter/X handles are interpolated straight into a URL, so anything outside
 * the real handle alphabet (`@`, `/`, `?`, whitespace, dots) must never be
 * rendered as a link.
 */
const TWITTER_HANDLE_PATTERN = /^[A-Za-z0-9_]{1,15}$/;

export function MakerBadge({
  maker,
  withPopover = true,
  size = 'sm',
  className = '',
}: MakerBadgeProps): React.ReactElement {
  const [isOpen, setIsOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLSpanElement | null>(null);
  const popoverId = React.useId();
  const closeTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = React.useCallback((): void => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);

  const open = React.useCallback((): void => {
    clearTimer();
    setIsOpen(true);
  }, [clearTimer]);

  const scheduleClose = React.useCallback((): void => {
    clearTimer();
    closeTimer.current = setTimeout(() => setIsOpen(false), 120);
  }, [clearTimer]);

  React.useEffect(() => clearTimer, [clearTimer]);

  React.useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    const handleDocumentClick = (event: MouseEvent | TouchEvent): void => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleDocumentClick);
    document.addEventListener('touchstart', handleDocumentClick);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleDocumentClick);
      document.removeEventListener('touchstart', handleDocumentClick);
    };
  }, [isOpen]);

  const avatarSize = size === 'sm' ? 'xs' : 'sm';

  return (
    <span
      ref={containerRef}
      className={['relative inline-flex max-w-full', className].filter(Boolean).join(' ')}
      onMouseEnter={withPopover ? open : undefined}
      onMouseLeave={withPopover ? scheduleClose : undefined}
      onFocus={withPopover ? open : undefined}
      onBlur={withPopover ? scheduleClose : undefined}
      aria-describedby={withPopover && isOpen ? popoverId : undefined}
    >
      <span className="inline-flex max-w-full items-center gap-1.5">
        <Avatar src={maker.avatarUrl} name={maker.name} size={avatarSize} />
        <span className="truncate text-xs font-semibold text-ink-light dark:text-ink-dark">
          {maker.name}
        </span>
        {maker.isMaker ? (
          <span className="rounded bg-brand-orange/10 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-brand-orange uppercase">
            Maker
          </span>
        ) : null}
      </span>

      {withPopover && isOpen ? (
        <span
          id={popoverId}
          className="absolute top-full left-0 z-50 mt-2 w-72 rounded-xl border border-border-light bg-surface-light p-3 text-left shadow-raised animate-fade-in dark:border-border-dark dark:bg-surface-dark"
        >
          <span className="flex items-start gap-3">
            <Avatar src={maker.avatarUrl} name={maker.name} size="lg" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold text-ink-light dark:text-ink-dark">
                {maker.name}
              </span>
              <span className="block truncate text-xs text-ink-muted-light dark:text-ink-muted-dark">
                @{maker.username}
              </span>
            </span>
          </span>

          <span className="mt-2 block text-xs leading-relaxed text-ink-muted-light dark:text-ink-muted-dark">
            {maker.headline}
          </span>

          {maker.websiteUrl || maker.twitterHandle ? (
            <span className="mt-3 flex flex-wrap items-center gap-3">
              {maker.websiteUrl && isValidHttpUrl(maker.websiteUrl) ? (
                <a
                  href={maker.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-brand-orange hover:underline"
                >
                  <ExternalLink aria-hidden="true" className="h-3 w-3" />
                  Website
                </a>
              ) : null}
              {maker.twitterHandle && TWITTER_HANDLE_PATTERN.test(maker.twitterHandle) ? (
                <a
                  href={`https://twitter.com/${maker.twitterHandle}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-ink-muted-light hover:text-ink-light dark:text-ink-muted-dark dark:hover:text-ink-dark"
                >
                  @{maker.twitterHandle}
                </a>
              ) : null}
            </span>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}
