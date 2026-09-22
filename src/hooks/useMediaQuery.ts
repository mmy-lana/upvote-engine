'use client';

import * as React from 'react';

/**
 * Viewport detection built on `useSyncExternalStore`, so the server snapshot is
 * always `false` and hydration never mismatches.
 */

export const MEDIA_QUERIES = {
  /** 360px – 429px: small phones (iPhone SE, Galaxy A). */
  smallPhone: '(max-width: 429px)',
  /** 430px – 767px: large phones (Pro Max, Pixel XL). */
  largePhone: '(min-width: 430px) and (max-width: 767px)',
  /** Below the tablet breakpoint — the range that gets bottom navigation. */
  belowTablet: '(max-width: 767px)',
  /** 768px – 1023px: tablets. */
  tablet: '(min-width: 768px) and (max-width: 1023px)',
  /** 1024px and up: laptops and desktops. */
  desktop: '(min-width: 1024px)',
  /** 1440px and up: ultra-wide displays. */
  largeDesktop: '(min-width: 1440px)',
} as const;

export type MediaQueryName = keyof typeof MEDIA_QUERIES;

export interface ViewportState {
  isSmallPhone: boolean;
  isLargePhone: boolean;
  /** True on phones only (≤767px): bottom navigation and bottom sheets apply. */
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isLargeDesktop: boolean;
}

function subscribeToQuery(query: string, onStoreChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => undefined;
  }

  const mediaQueryList = window.matchMedia(query);
  mediaQueryList.addEventListener('change', onStoreChange);
  return () => mediaQueryList.removeEventListener('change', onStoreChange);
}

function getQuerySnapshot(query: string): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia(query).matches;
}

/** Tracks a single CSS media query. Returns `false` during SSR and first paint. */
export function useMediaQuery(query: string): boolean {
  const subscribe = React.useCallback(
    (onStoreChange: () => void) => subscribeToQuery(query, onStoreChange),
    [query],
  );
  const getSnapshot = React.useCallback(() => getQuerySnapshot(query), [query]);
  const getServerSnapshot = React.useCallback(() => false, []);

  return React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function useNamedMediaQuery(name: MediaQueryName): boolean {
  return useMediaQuery(MEDIA_QUERIES[name]);
}

/** True on phone viewports (≤767px). */
export function useIsMobile(): boolean {
  return useNamedMediaQuery('belowTablet');
}

/** Every breakpoint the responsive layout cares about, in one call. */
export function useViewport(): ViewportState {
  const isSmallPhone = useNamedMediaQuery('smallPhone');
  const isLargePhone = useNamedMediaQuery('largePhone');
  const isMobile = useNamedMediaQuery('belowTablet');
  const isTablet = useNamedMediaQuery('tablet');
  const isDesktop = useNamedMediaQuery('desktop');
  const isLargeDesktop = useNamedMediaQuery('largeDesktop');

  return { isSmallPhone, isLargePhone, isMobile, isTablet, isDesktop, isLargeDesktop };
}
