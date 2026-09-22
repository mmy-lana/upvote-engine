import * as React from 'react';

export type SkeletonShape = 'line' | 'block' | 'circle';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  shape?: SkeletonShape;
  width?: string | number;
  height?: string | number;
  /** Renders N stacked lines with the last one shortened, like a paragraph. */
  lines?: number;
}

const SHIMMER =
  'animate-shimmer bg-gray-100 bg-[length:180%_100%] bg-[linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.7)_50%,transparent_100%)] dark:bg-gray-800 dark:bg-[linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.06)_50%,transparent_100%)]';

const SHAPE_STYLES: Record<SkeletonShape, string> = {
  line: 'h-3 w-full rounded',
  block: 'h-24 w-full rounded-xl',
  circle: 'rounded-full',
};

function toCssSize(value: string | number | undefined): string | undefined {
  if (value === undefined) return undefined;
  return typeof value === 'number' ? `${value}px` : value;
}

export function Skeleton({
  shape = 'line',
  width,
  height,
  lines,
  className = '',
  style,
  ...rest
}: SkeletonProps): React.ReactElement {
  const sizeStyle: React.CSSProperties = {
    width: toCssSize(width),
    height: toCssSize(height),
  };

  if (typeof lines === 'number' && lines > 1) {
    return (
      <div
        {...rest}
        role="status"
        aria-busy="true"
        aria-live="polite"
        className={`flex w-full flex-col gap-2 ${className}`}
      >
        <span className="sr-only">Loading content…</span>
        {Array.from({ length: lines }, (_, index) => (
          <div
            key={index}
            aria-hidden="true"
            style={{
              ...sizeStyle,
              width: index === lines - 1 ? '62%' : (toCssSize(width) ?? '100%'),
            }}
            className={`${SHIMMER} ${SHAPE_STYLES.line}`}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      {...rest}
      role="status"
      aria-busy="true"
      style={{ ...sizeStyle, ...style }}
      className={`${SHIMMER} ${SHAPE_STYLES[shape]} ${className}`}
    >
      <span className="sr-only">Loading…</span>
    </div>
  );
}

/** Mirrors the ProductCard layout: 56px logo, two text lines, and the upvote control. */
export function ProductCardSkeleton(): React.ReactElement {
  return (
    <div
      aria-hidden="true"
      className="flex items-center justify-between gap-4 rounded-xl border border-border-light bg-surface-light p-3 sm:p-4 dark:border-border-dark dark:bg-surface-dark"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3.5 sm:gap-4">
        <div className={`${SHIMMER} h-12 w-12 shrink-0 rounded-xl sm:h-14 sm:w-14`} />
        <div className="min-w-0 flex-1 space-y-2">
          <div className={`${SHIMMER} h-4 w-40 max-w-[60%] rounded`} />
          <div className={`${SHIMMER} h-3 w-full max-w-[85%] rounded`} />
          <div className={`${SHIMMER} h-3 w-16 rounded`} />
        </div>
      </div>
      <div className={`${SHIMMER} h-11 w-14 shrink-0 rounded-xl`} />
    </div>
  );
}

export function ProductFeedSkeleton({ count = 5 }: { count?: number }): React.ReactElement {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3">
      <span className="sr-only">Loading launches…</span>
      {Array.from({ length: count }, (_, index) => (
        <ProductCardSkeleton key={index} />
      ))}
    </div>
  );
}

export function CommentThreadSkeleton({ count = 3 }: { count?: number }): React.ReactElement {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only">Loading discussion…</span>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} aria-hidden="true" className="flex gap-3">
          <div className={`${SHIMMER} h-9 w-9 shrink-0 rounded-full`} />
          <div className="flex-1 space-y-2">
            <div className={`${SHIMMER} h-3 w-32 rounded`} />
            <div className={`${SHIMMER} h-3 w-full rounded`} />
            <div className={`${SHIMMER} h-3 w-3/5 rounded`} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ProductDetailSkeleton(): React.ReactElement {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-6">
      <span className="sr-only">Loading product details…</span>
      <div aria-hidden="true" className="flex items-start gap-4">
        <div className={`${SHIMMER} h-16 w-16 shrink-0 rounded-2xl`} />
        <div className="flex-1 space-y-3">
          <div className={`${SHIMMER} h-5 w-48 max-w-[70%] rounded`} />
          <div className={`${SHIMMER} h-3 w-full max-w-[90%] rounded`} />
          <div className="flex gap-2">
            <div className={`${SHIMMER} h-5 w-20 rounded-full`} />
            <div className={`${SHIMMER} h-5 w-16 rounded-full`} />
          </div>
        </div>
      </div>
      <div className={`${SHIMMER} aspect-[16/9] w-full rounded-xl`} />
      <div className="space-y-2">
        <div className={`${SHIMMER} h-3 w-full rounded`} />
        <div className={`${SHIMMER} h-3 w-full rounded`} />
        <div className={`${SHIMMER} h-3 w-2/3 rounded`} />
      </div>
    </div>
  );
}

export function SidebarSkeleton(): React.ReactElement {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only">Loading sidebar…</span>
      {Array.from({ length: 3 }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="space-y-3 rounded-xl border border-border-light bg-surface-light p-4 dark:border-border-dark dark:bg-surface-dark"
        >
          <div className={`${SHIMMER} h-3 w-28 rounded`} />
          <div className={`${SHIMMER} h-3 w-full rounded`} />
          <div className={`${SHIMMER} h-3 w-4/5 rounded`} />
        </div>
      ))}
    </div>
  );
}
