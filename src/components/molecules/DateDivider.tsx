import * as React from 'react';

export interface DateDividerProps {
  /** "Today", "Yesterday" or a formatted calendar day. */
  label: string;
  /** Optional UTC calendar day key (`YYYY-MM-DD`) for the `dateTime` attribute. */
  dateKey?: string;
  /** Number of launches in the bucket. */
  count?: number;
  className?: string;
}

export function DateDivider({
  label,
  dateKey,
  count,
  className = '',
}: DateDividerProps): React.ReactElement {
  const isToday = label === 'Today';

  return (
    <div className={['flex items-center gap-3', className].filter(Boolean).join(' ')}>
      <h2 className="flex items-center gap-2 text-xs font-bold tracking-wide text-ink-light uppercase dark:text-ink-dark">
        {isToday ? (
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-brand-orange" />
        ) : null}
        <time dateTime={dateKey}>{label}</time>
      </h2>

      <span aria-hidden="true" className="h-px flex-1 bg-border-light dark:bg-border-dark" />

      {typeof count === 'number' ? (
        <span className="shrink-0 text-xs font-medium text-ink-muted-light tabular-nums dark:text-ink-muted-dark">
          {count} {count === 1 ? 'launch' : 'launches'}
        </span>
      ) : null}
    </div>
  );
}
