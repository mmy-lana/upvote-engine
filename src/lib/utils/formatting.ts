/**
 * Display formatting helpers: compact counters, relative timestamps and text
 * truncation. Every helper is pure and total — unparseable input degrades to a
 * neutral placeholder instead of throwing or rendering "NaN".
 */

const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 3_600_000;
const MS_PER_DAY = 86_400_000;

const UNKNOWN_TIMESTAMP = '—';

const COMPACT_UNITS = [
  { threshold: 1_000_000_000, suffix: 'b' },
  { threshold: 1_000_000, suffix: 'm' },
  { threshold: 1_000, suffix: 'k' },
] as const;

const monthDayFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
});

const monthDayYearFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

const longDateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});

function toDate(value: string | number | Date): Date | null {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

/** `1_450 → "1.5k"`, `12_400 → "12.4k"`, `999 → "999"`, `999_999 → "1m"`. */
export function formatCompactNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';

  const sign = value < 0 ? '-' : '';
  const absolute = Math.abs(value);

  let unitIndex = COMPACT_UNITS.findIndex((unit) => absolute >= unit.threshold);
  if (unitIndex === -1) return `${sign}${Math.round(absolute)}`;

  let scaled = absolute / COMPACT_UNITS[unitIndex].threshold;

  // Promote to the next unit whenever rounding would print "1000k".
  if (scaled >= 999.95 && unitIndex > 0) {
    unitIndex -= 1;
    scaled = absolute / COMPACT_UNITS[unitIndex].threshold;
  }

  const rounded = Math.round(scaled * 10) / 10;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);

  return `${sign}${text}${COMPACT_UNITS[unitIndex].suffix}`;
}

/** Upvote counters use the compact format on every surface. */
export function formatUpvoteCount(value: number): string {
  return formatCompactNumber(value);
}

/**
 * `"just now"` · `"12m ago"` · `"3h ago"` · `"5d ago"` · `"Mar 4"` · `"Mar 4, 2025"`.
 * Anything younger than one full minute renders as `"just now"`, so the minute
 * bucket below can never print a nonsensical `"0m ago"`; future timestamps
 * clamp to `"just now"` as well.
 */
export function formatRelativeTime(
  value: string | number | Date,
  now: Date = new Date(),
): string {
  const date = toDate(value);
  if (!date) return UNKNOWN_TIMESTAMP;

  const diff = now.getTime() - date.getTime();
  if (diff < MS_PER_MINUTE) return 'just now';

  const minutes = Math.floor(diff / MS_PER_MINUTE);
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(diff / MS_PER_HOUR);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(diff / MS_PER_DAY);
  if (days < 7) return `${days}d ago`;

  if (days < 365) return monthDayFormatter.format(date);
  return monthDayYearFormatter.format(date);
}

/** `"March 4, 2026"` */
export function formatAbsoluteDate(value: string | number | Date): string {
  const date = toDate(value);
  return date ? longDateFormatter.format(date) : UNKNOWN_TIMESTAMP;
}

/** `"Mar 4"` — used for compact metadata rows. */
export function formatShortDate(value: string | number | Date): string {
  const date = toDate(value);
  return date ? monthDayFormatter.format(date) : UNKNOWN_TIMESTAMP;
}

/** ISO-8601 string for any accepted timestamp input. */
export function toIsoTimestamp(value: string | number | Date): string {
  const date = toDate(value);
  return (date ?? new Date()).toISOString();
}

export function pluralize(count: number, singular: string, plural?: string): string {
  const label = count === 1 ? singular : (plural ?? `${singular}s`);
  return `${count} ${label}`;
}

/** `"1 comment"` / `"12 comments"` */
export function formatCommentCount(count: number): string {
  return pluralize(count, 'comment');
}

/** `"1 product"` / `"12 products"` */
export function formatProductCount(count: number): string {
  return pluralize(count, 'product');
}

export function formatUpvoteLabel(count: number): string {
  return pluralize(count, 'upvote');
}

/** Collapses whitespace and clips to `maxLength`, appending an ellipsis when clipped. */
export function truncateText(value: string, maxLength: number): string {
  const normalized = value.replace(/\s+/g, ' ').trim();
  if (maxLength <= 0) return '';
  if (normalized.length <= maxLength) return normalized;

  const clipped = normalized.slice(0, maxLength - 1);
  const lastSpace = clipped.lastIndexOf(' ');
  const readable = lastSpace > maxLength * 0.6 ? clipped.slice(0, lastSpace) : clipped;

  return `${readable.trimEnd()}…`;
}

/** `"https://neuralforge.dev/pricing"` → `"neuralforge.dev"` */
export function formatHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export { UNKNOWN_TIMESTAMP };
