'use client';

import * as React from 'react';
import Image from 'next/image';
import { isOptimizableImageSrc } from '@/lib/utils/images';

export interface RemoteImageProps {
  src: string;
  alt: string;
  /** Fills the nearest positioned ancestor; mirrors the `next/image` fill mode. */
  fill?: boolean;
  width?: number;
  height?: number;
  sizes?: string;
  priority?: boolean;
  className?: string;
  /** Called when the browser fails to load the source, so callers can fall back. */
  onError?: () => void;
  'aria-hidden'?: React.AriaAttributes['aria-hidden'];
}

/**
 * Image element that never crashes on an unknown host: allow-listed sources are
 * optimized by Next, everything else is rendered directly.
 */
export function RemoteImage({
  src,
  alt,
  fill = false,
  width,
  height,
  sizes,
  priority = false,
  className = '',
  onError,
  'aria-hidden': ariaHidden,
}: RemoteImageProps): React.ReactElement {
  if (isOptimizableImageSrc(src)) {
    return (
      <Image
        src={src}
        alt={alt}
        aria-hidden={ariaHidden}
        fill={fill || undefined}
        width={fill ? undefined : width}
        height={fill ? undefined : height}
        sizes={sizes}
        priority={priority}
        onError={onError}
        className={className}
      />
    );
  }

  // Defence in depth: stored URLs are validated on submit, but any legacy or
  // hand-edited record could still carry a `javascript:`/`data:` scheme.
  const isSafeProtocol = src.startsWith('/') || src.startsWith('https://');

  if (!isSafeProtocol) {
    return (
      <div
        role="presentation"
        aria-hidden="true"
        className={fill ? `absolute inset-0 h-full w-full bg-gray-100 dark:bg-gray-800 ${className}` : className}
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- user-supplied hosts intentionally bypass the optimizer
    <img
      src={src}
      alt={alt}
      aria-hidden={ariaHidden}
      width={fill ? undefined : width}
      height={fill ? undefined : height}
      sizes={sizes}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={onError}
      className={fill ? `absolute inset-0 h-full w-full ${className}` : className}
    />
  );
}
