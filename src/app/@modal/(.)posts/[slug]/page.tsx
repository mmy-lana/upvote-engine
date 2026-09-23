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
    // This intercepted modal is only ever reached through an intra-app navigation:
    // a hard load of `/posts/[slug]` renders the full page route instead, so there
    // is always an in-app entry to pop. `history.state.idx` is not usable here
    // because the App Router no longer writes it (it stores only `__NA` and
    // `__PRIVATE_NEXTJS_INTERNALS_TREE`), so the guard falls back to the stack
    // depth and only pushes the feed when there is genuinely nothing to pop.
    if (typeof window !== 'undefined' && window.history.length > 1) {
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
