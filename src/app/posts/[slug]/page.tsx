import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { ProductDetailScreen } from '@/components/organisms/ProductDetailView';
import { TrendingSidebar } from '@/components/organisms/TrendingSidebar';
import { decodeRouteSlug } from '@/lib/algorithms/slug';
import { isSeedProductSlug } from '@/lib/db/seed-data';

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const resolvedSlug = decodeRouteSlug(slug);

  // UI-001: an unknown slug must answer HTTP 404, never a 200 soft-404. The
  // server can only vouch for the seeded catalog; launches the visitor
  // submitted locally live in the browser store and are recovered client-side
  // by the not-found boundary of this segment.
  if (!isSeedProductSlug(resolvedSlug)) {
    notFound();
  }

  return (
    <div className="mx-auto grid w-full max-w-[1200px] grid-cols-1 gap-6 px-4 py-6 pb-28 lg:grid-cols-[minmax(0,1fr)_320px] lg:pb-10 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0">
        <Link
          href="/"
          className="mb-4 inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-ink-muted-light transition-colors duration-150 hover:bg-gray-100 hover:text-ink-light dark:text-ink-muted-dark dark:hover:bg-gray-800 dark:hover:text-ink-dark"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Back to the feed
        </Link>

        <ProductDetailScreen slug={resolvedSlug} variant="page" />
      </div>

      <div className="min-w-0">
        <TrendingSidebar />
      </div>
    </div>
  );
}
