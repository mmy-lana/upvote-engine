'use client';

import * as React from 'react';
import { useParams } from 'next/navigation';
import { decodeRouteSlug } from '@/lib/algorithms/slug';
import { LaunchMissingState, ProductDetailScreen } from '@/components/organisms/ProductDetailView';
import { getProductBySlug } from '@/lib/db/repository';

/**
 * Friendly 404 boundary for `/posts/[slug]` (UI-001): the route answers HTTP
 * 404 for any slug outside the seeded catalog, and this boundary keeps the
 * response human-friendly instead of the framework default.
 *
 * Launches the visitor submitted locally exist only in the browser store — the
 * server cannot vouch for them, so they arrive here too. When the local store
 * holds the slug, the regular detail screen is re-mounted so a reload of a
 * locally submitted launch still shows it; otherwise the shared "launch
 * missing" state renders with the 404.
 */
export default function PostNotFound(): React.ReactElement {
  const params = useParams<{ slug: string }>();
  const slug = React.useMemo(() => {
    const value = params?.slug;
    // Decode exactly like the page route so the boundary resolves the same
    // slug the route compared against the seeded catalog.
    if (typeof value === 'string') return decodeRouteSlug(value);
    if (Array.isArray(value)) return decodeRouteSlug(value[0] ?? '');
    return '';
  }, [params]);

  const [hasLocalProduct, setHasLocalProduct] = React.useState(false);

  React.useEffect(() => {
    if (!slug) return undefined;
    let isActive = true;

    void getProductBySlug(slug)
      .then((product) => {
        if (isActive && product) setHasLocalProduct(true);
      })
      .catch(() => {
        // A storage read failure keeps the friendly missing state; never throw
        // from inside a not-found boundary.
      });

    return () => {
      isActive = false;
    };
  }, [slug]);

  if (hasLocalProduct) {
    return <ProductDetailScreen slug={slug} variant="page" />;
  }

  return <LaunchMissingState slug={slug} />;
}
