'use client';

import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import type { Product } from '@/types';
import { DetailModalSheet } from '@/components/templates/DetailModalSheet';
import { ProductDetailScreen } from '@/components/organisms/ProductDetailView';
import { decodeRouteSlug } from '@/lib/algorithms/slug';

/**
 * Intercepting route: opening a product from the feed renders this dialog over
 * the feed (desktop) or as a slide-up sheet (mobile), while the URL keeps
 * pointing at `/posts/[slug]` so the view stays shareable and reloadable.
 */
export default function ProductModalPage(): React.ReactElement {
  const router = useRouter();
  const params = useParams<{ slug: string }>();
  const [label, setLabel] = React.useState('Product details');

  const slug = React.useMemo(() => {
    const value = params?.slug;
    // Decode exactly like the `/posts/[slug]` page route so the intercepted
    // modal and the full page resolve the same product for the same URL.
    if (typeof value === 'string') return decodeRouteSlug(value);
    if (Array.isArray(value)) return decodeRouteSlug(value[0] ?? '');
    return '';
  }, [params]);

  const handleClose = React.useCallback((): void => {
    // Deep links have no in-app history to return to, so fall back to the feed.
    // `history.length` alone is not enough: it also counts the previous site, so
    // an arrival from an external referrer would send the visitor back out.
    if (
      typeof window !== 'undefined' &&
      window.history.length > 1 &&
      document.referrer.length > 0 &&
      document.referrer.startsWith(window.location.origin)
    ) {
      router.back();
      return;
    }
    router.push('/');
  }, [router]);

  const handleProductLoaded = React.useCallback((product: Product): void => {
    setLabel(product.name);
  }, []);

  return (
    <DetailModalSheet label={label} onClose={handleClose}>
      <ProductDetailScreen
        slug={slug}
        variant="sheet"
        onProductLoaded={handleProductLoaded}
      />
    </DetailModalSheet>
  );
}
