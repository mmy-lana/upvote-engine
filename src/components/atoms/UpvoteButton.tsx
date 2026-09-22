'use client';

import * as React from 'react';
import { ChevronUp } from 'lucide-react';
import { formatCompactNumber } from '@/lib/utils/formatting';

export type UpvoteOrientation = 'vertical' | 'horizontal';
export type UpvoteSize = 'sm' | 'md' | 'lg';

export interface UpvoteButtonProps {
  count: number;
  hasUpvoted: boolean;
  /** Receives the click event so callers can stop propagation away from card navigation. */
  onUpvote: (event: React.MouseEvent<HTMLButtonElement>) => void;
  orientation?: UpvoteOrientation;
  size?: UpvoteSize;
  disabled?: boolean;
  /** Set while the optimistic mutation is in flight. */
  isPending?: boolean;
  /** Hides the numeric counter (used in dense mobile rows). */
  showCount?: boolean;
  className?: string;
}

const BASE_STYLES =
  'group/upvote relative inline-flex select-none touch-manipulation items-center justify-center border font-semibold tabular-nums transition-[background-color,border-color,color,transform,box-shadow] duration-150 active:scale-90 disabled:pointer-events-none disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/40 focus-visible:ring-offset-1';

const INACTIVE_STYLES =
  'border-border-light bg-surface-light text-ink-light hover:border-brand-orange hover:text-brand-orange dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark dark:hover:border-brand-orange dark:hover:text-brand-orange';

const ACTIVE_STYLES =
  'border-brand-orange bg-brand-orange text-white shadow-sm shadow-brand-orange/30 hover:bg-brand-hover hover:border-brand-hover';

const VERTICAL_SIZE_STYLES: Record<UpvoteSize, string> = {
  // Vertical desktop control: chevron above the count.
  sm: 'w-11 min-h-[44px] flex-col gap-0.5 rounded-lg py-1 text-[11px]',
  md: 'w-14 min-h-[58px] flex-col gap-0.5 rounded-xl py-1.5 text-xs',
  lg: 'w-16 min-h-[66px] flex-col gap-1 rounded-xl py-2 text-sm',
};

const HORIZONTAL_SIZE_STYLES: Record<UpvoteSize, string> = {
  // Horizontal mobile control: every size clears the 44x44px touch target.
  sm: 'h-11 min-w-[44px] flex-row gap-1 rounded-lg px-2.5 text-xs',
  md: 'h-11 min-w-[44px] flex-row gap-1.5 rounded-lg px-3 text-sm',
  lg: 'h-12 min-w-[48px] flex-row gap-2 rounded-xl px-4 text-base',
};

const CHEVRON_SIZE: Record<UpvoteSize, number> = { sm: 14, md: 16, lg: 18 };

export function UpvoteButton({
  count,
  hasUpvoted,
  onUpvote,
  orientation = 'vertical',
  size = 'md',
  disabled = false,
  isPending = false,
  showCount = true,
  className = '',
}: UpvoteButtonProps): React.ReactElement {
  const isVertical = orientation === 'vertical';

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>): void => {
    event.preventDefault();
    event.stopPropagation();
    if (disabled || isPending) return;
    onUpvote(event);
  };

  const label = hasUpvoted
    ? `Remove your upvote. Current count: ${count}`
    : `Upvote this product. Current count: ${count}`;

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      aria-pressed={hasUpvoted}
      aria-label={label}
      title={hasUpvoted ? 'Remove upvote' : 'Upvote'}
      className={[
        BASE_STYLES,
        hasUpvoted ? ACTIVE_STYLES : INACTIVE_STYLES,
        isVertical ? VERTICAL_SIZE_STYLES[size] : HORIZONTAL_SIZE_STYLES[size],
        isPending ? 'opacity-90' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <ChevronUp
        aria-hidden="true"
        size={CHEVRON_SIZE[size]}
        strokeWidth={3}
        className={`shrink-0 transition-transform duration-150 ${
          hasUpvoted ? '' : 'group-hover/upvote:-translate-y-0.5'
        }`}
      />
      {showCount ? (
        <span className="font-bold leading-none">{formatCompactNumber(count)}</span>
      ) : null}
    </button>
  );
}
