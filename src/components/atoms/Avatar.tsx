'use client';

import * as React from 'react';
import { RemoteImage } from './RemoteImage';

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export interface AvatarProps {
  /** Remote or local image URL. Falls back to deterministic initials when missing or broken. */
  src?: string | null;
  /** Full name — used for the accessible label and the fallback initials. */
  name: string;
  size?: AvatarSize;
  /** Adds a subtle ring, useful when avatars overlap. */
  ring?: boolean;
  className?: string;
}

const SIZE_PIXELS: Record<AvatarSize, number> = {
  xs: 20,
  sm: 28,
  md: 36,
  lg: 48,
  xl: 64,
};

const FALLBACK_PALETTE = [
  '#FF6154',
  '#0EA5E9',
  '#8B5CF6',
  '#F59E0B',
  '#10B981',
  '#EC4899',
  '#6366F1',
] as const;

function hashString(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  }
  return Math.abs(hash);
}

/** First letters of the first two words, e.g. "Maya Okafor" → "MO". */
export function getInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0);

  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();

  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

/** Stable background colour per name so fallbacks never flicker between renders. */
export function getFallbackColor(name: string): string {
  return FALLBACK_PALETTE[hashString(name) % FALLBACK_PALETTE.length];
}

export function Avatar({
  src,
  name,
  size = 'md',
  ring = false,
  className = '',
}: AvatarProps): React.ReactElement {
  const [hasFailed, setHasFailed] = React.useState(false);
  const pixels = SIZE_PIXELS[size];
  const showImage = typeof src === 'string' && src.length > 0 && !hasFailed;

  // A new source deserves a fresh attempt, otherwise one broken URL poisons the avatar.
  React.useEffect(() => {
    setHasFailed(false);
  }, [src]);

  const ringStyles = ring
    ? 'ring-2 ring-surface-light dark:ring-surface-dark'
    : '';

  if (!showImage) {
    return (
      <span
        role="img"
        aria-label={name}
        style={{
          width: pixels,
          height: pixels,
          backgroundColor: getFallbackColor(name),
          fontSize: Math.max(10, Math.round(pixels * 0.36)),
        }}
        className={[
          'inline-flex shrink-0 select-none items-center justify-center rounded-full font-bold text-white',
          ringStyles,
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {getInitials(name)}
      </span>
    );
  }

  return (
    <RemoteImage
      src={src}
      alt={name}
      width={pixels}
      height={pixels}
      sizes={`${pixels}px`}
      onError={() => setHasFailed(true)}
      className={[
        'shrink-0 rounded-full bg-gray-100 object-cover dark:bg-gray-800',
        ringStyles,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    />
  );
}
