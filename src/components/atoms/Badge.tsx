import * as React from 'react';

export type BadgeVariant = 'neutral' | 'topic' | 'rank' | 'maker' | 'outline' | 'success';
export type BadgeSize = 'sm' | 'md';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
  icon?: React.ReactNode;
  /** Applies the interactive affordances (hover + focus ring) for clickable badges. */
  interactive?: boolean;
}

const BASE_STYLES =
  'inline-flex max-w-full items-center gap-1 rounded-full font-medium leading-none transition-colors duration-150';

const VARIANT_STYLES: Record<BadgeVariant, string> = {
  neutral:
    'bg-gray-100 text-ink-muted-light dark:bg-gray-800 dark:text-ink-muted-dark',
  topic:
    'bg-gray-100 text-ink-muted-light hover:bg-gray-200 hover:text-ink-light dark:bg-gray-800 dark:text-ink-muted-dark dark:hover:bg-gray-700 dark:hover:text-ink-dark',
  rank: 'bg-brand-orange/10 text-brand-orange dark:bg-brand-orange/15',
  maker:
    'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
  outline:
    'border border-border-light text-ink-muted-light dark:border-border-dark dark:text-ink-muted-dark',
  success:
    'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
};

const SIZE_STYLES: Record<BadgeSize, string> = {
  sm: 'px-2 py-0.5 text-[11px]',
  md: 'px-2.5 py-1 text-xs',
};

export function Badge({
  variant = 'neutral',
  size = 'sm',
  icon,
  interactive = false,
  className = '',
  children,
  ...rest
}: BadgeProps): React.ReactElement {
  return (
    <span
      {...rest}
      className={[
        BASE_STYLES,
        VARIANT_STYLES[variant],
        SIZE_STYLES[size],
        interactive
          ? 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/40'
          : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {icon ? (
        <span aria-hidden="true" className="shrink-0">
          {icon}
        </span>
      ) : null}
      <span className="truncate">{children}</span>
    </span>
  );
}
