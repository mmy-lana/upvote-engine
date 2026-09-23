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
    // Check whether this navigation occurred intra-app by reading the Next.js history state index.
    const hasHistoryEntry = typeof window !== 'undefined' && window.history.state?.idx > 0;

    if (hasHistoryEntry) {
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
