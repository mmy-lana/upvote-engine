'use client';

import * as React from 'react';
import Link from 'next/link';
import { CalendarDays, ExternalLink, MessageSquare, PackageOpen, Users } from 'lucide-react';
import type { ID, Product, User } from '@/types';
import { Badge } from '@/components/atoms/Badge';
import { Button } from '@/components/atoms/Button';
import { DemoDataNotice } from '@/components/atoms/DemoDataNotice';
import { RemoteImage } from '@/components/atoms/RemoteImage';
import { UpvoteButton } from '@/components/atoms/UpvoteButton';
import { ProductDetailSkeleton } from '@/components/atoms/Skeleton';
import { MediaGallery } from '@/components/molecules/MediaGallery';
import { MakerBadge } from '@/components/molecules/MakerBadge';
import { ShareButton } from '@/components/molecules/ShareButton';
import { CommentTree } from '@/components/organisms/CommentTree';
import { useUpvote } from '@/hooks/useUpvote';
import { useComments } from '@/hooks/useComments';
import { getUsersMap } from '@/lib/db/repository';
import { formatAbsoluteDate, formatCompactNumber, formatHostname } from '@/lib/utils/formatting';

export interface ProductDetailViewProps {
  product: Product;
  makers: readonly User[];
  hasUpvoted: boolean;
  onUpvote: () => void;
  isUpvotePending?: boolean;
  /** Discussion section (CommentTree) rendered below the description. */
  discussion: React.ReactNode;
  /**
   * `page` renders the standalone route, `sheet` renders inside the modal /
   * bottom sheet where the mobile action bar is pinned to the sheet footer.
   */
  variant?: 'page' | 'sheet';
  className?: string;
}

function topicLabel(topic: string): string {
  return topic.replace(/-/g, ' ');
}

export function ProductDetailView({
  product,
  makers,
  hasUpvoted,
  onUpvote,
  isUpvotePending = false,
  discussion,
  variant = 'page',
  className = '',
}: ProductDetailViewProps): React.ReactElement {
  const descriptionParagraphs = product.description
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);

  // Re-check the scheme at invocation time: stored records are not re-validated
  // on read, and `window.open` would happily follow a `javascript:` URL.
  const handleOpenWebsite = (): void => {
    if (/^https:\/\//i.test(product.websiteUrl)) {
      window.open(product.websiteUrl, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <article className={['flex flex-col gap-6', className].filter(Boolean).join(' ')}>
      <DemoDataNotice />

      <header className="flex flex-col gap-4">
        <div className="flex items-start gap-3.5 sm:gap-4">
          <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-border-light bg-gray-50 sm:h-20 sm:w-20 dark:border-border-dark dark:bg-gray-900">
            <RemoteImage
              src={product.logoUrl}
              alt=""
              aria-hidden="true"
              fill
              priority
              sizes="80px"
              className="object-cover"
            />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-extrabold tracking-tight text-ink-light sm:text-2xl dark:text-ink-dark">
                {product.name}
              </h1>
              {typeof product.dailyRank === 'number' ? (
                <Badge variant="rank" size="sm" className="tabular-nums">
                  #{product.dailyRank} today
                </Badge>
              ) : null}
              {product.status === 'live' ? (
                <Badge variant="success" size="sm">
                  Live
                </Badge>
              ) : (
                <Badge variant="outline" size="sm">
                  Pending
                </Badge>
              )}
            </div>

            <p className="mt-1 text-sm text-ink-muted-light sm:text-base dark:text-ink-muted-dark">
              {product.tagline}
            </p>

            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {(Array.isArray(product.topics) ? product.topics : []).map((topic) => (
                <Badge key={topic} variant="topic" size="sm" className="capitalize">
                  {topicLabel(topic)}
                </Badge>
              ))}
            </div>
          </div>

          <div className="hidden shrink-0 md:block">
            <UpvoteButton
              count={product.upvoteCount}
              hasUpvoted={hasUpvoted}
              isPending={isUpvotePending}
              onUpvote={onUpvote}
              orientation="vertical"
              size="lg"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
            size="md"
            iconLeft={<ExternalLink aria-hidden="true" className="h-4 w-4" />}
            onClick={handleOpenWebsite}
          >
            Visit {formatHostname(product.websiteUrl)}
          </Button>

          <ShareButton
            title={product.name}
            text={product.tagline}
            url={typeof window === 'undefined' ? undefined : window.location.href}
          />

          <dl className="ml-auto flex flex-wrap items-center gap-4 text-xs text-ink-muted-light dark:text-ink-muted-dark">
            <div className="flex items-center gap-1.5">
              <dt className="sr-only">Upvotes</dt>
              <dd className="flex items-center gap-1.5 font-semibold tabular-nums">
                <span className="text-brand-orange">
                  {formatCompactNumber(product.upvoteCount)}
                </span>
                upvotes
              </dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt className="sr-only">Comments</dt>
              <dd className="flex items-center gap-1.5 tabular-nums">
                <MessageSquare aria-hidden="true" className="h-3.5 w-3.5" />
                {product.commentCount}
              </dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt className="sr-only">Launched</dt>
              <dd className="flex items-center gap-1.5">
                <CalendarDays aria-hidden="true" className="h-3.5 w-3.5" />
                <time dateTime={product.featuredAt}>
                  {formatAbsoluteDate(product.featuredAt)}
                </time>
              </dd>
            </div>
          </dl>
        </div>
      </header>

      <MediaGallery media={product.media} productName={product.name} />

      {descriptionParagraphs.length > 0 ? (
        <section aria-labelledby="about-heading" className="flex flex-col gap-2">
          <h2
            id="about-heading"
            className="text-sm font-bold text-ink-light dark:text-ink-dark"
          >
            About {product.name}
          </h2>
          {descriptionParagraphs.map((paragraph, index) => (
            <p
              key={index}
              className="text-sm leading-relaxed text-ink-muted-light dark:text-ink-muted-dark break-words overflow-hidden"
            >
              {paragraph}
            </p>
          ))}
        </section>
      ) : null}

      {makers.length > 0 ? (
        <section aria-labelledby="makers-heading" className="flex flex-col gap-3">
          <h2
            id="makers-heading"
            className="flex items-center gap-2 text-sm font-bold text-ink-light dark:text-ink-dark"
          >
            <Users aria-hidden="true" className="h-4 w-4 text-ink-muted-light dark:text-ink-muted-dark" />
            {makers.length === 1 ? 'Maker' : 'Makers'}
          </h2>
          <ul className="flex flex-wrap gap-3">
            {makers.map((maker) => (
              <li
                key={maker.id}
                className="rounded-xl border border-border-light bg-surface-light px-3 py-2 dark:border-border-dark dark:bg-surface-dark"
              >
                <MakerBadge maker={maker} size="md" />
                <p className="mt-1 max-w-xs text-[11px] leading-relaxed text-ink-muted-light dark:text-ink-muted-dark">
                  {maker.headline}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {discussion}

      {/* Mobile sticky action bar: 44px+ targets, orange upvote CTA. Sits at
          z-50 so it stays above the sheet backdrop, and every child is allowed
          to shrink so a 360px viewport never scrolls sideways. */}
      <div
        className={[
          'fixed inset-x-0 bottom-0 z-50 flex items-center gap-2 border-t border-border-light bg-surface-light/95 px-2.5 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden dark:border-border-dark dark:bg-surface-dark/95',
          variant === 'sheet' ? 'sm:hidden' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <UpvoteButton
          count={product.upvoteCount}
          hasUpvoted={hasUpvoted}
          isPending={isUpvotePending}
          onUpvote={onUpvote}
          orientation="horizontal"
          size="md"
          className="shrink-0 min-w-[76px]"
        />
        <Button
          variant="secondary"
          size="md"
          className="flex-1 min-w-0 truncate"
          iconLeft={<ExternalLink aria-hidden="true" className="h-4 w-4 shrink-0" />}
          onClick={handleOpenWebsite}
        >
          <span className="truncate">Visit site</span>
        </Button>
      </div>
    </article>
  );
}

export interface LaunchMissingStateProps {
  /** The slug that could not be resolved; echoed back for clarity. */
  slug: string;
}

/**
 * Friendly "launch missing" state shared by the detail screen's empty result
 * and the `/posts/[slug]` not-found boundary (UI-001), so a hard 404 presents
 * the same human-readable recovery path as a soft one.
 */
export function LaunchMissingState({ slug }: LaunchMissingStateProps): React.ReactElement {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border-light bg-surface-light px-6 py-12 text-center dark:border-border-dark dark:bg-surface-dark">
      <PackageOpen aria-hidden="true" className="h-8 w-8 text-gray-400" />
      <div>
        <h1 className="text-base font-bold text-ink-light dark:text-ink-dark">
          This launch is not on this device
        </h1>
        <p className="mt-1 text-xs text-ink-muted-light dark:text-ink-muted-dark">
          &ldquo;{slug}&rdquo; is not in your local UpvoteEngine store. It may have been
          removed, or the link may be from another device.
        </p>
      </div>
      <Link
        href="/"
        className="inline-flex h-11 items-center rounded-lg bg-brand-orange px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-brand-hover"
      >
        Back to today&apos;s launches
      </Link>
    </div>
  );
}

export interface ProductDetailScreenProps {
  /** Product slug from the route. */
  slug: string;
  /** `page` for the standalone route, `sheet` inside the modal / bottom sheet. */
  variant?: 'page' | 'sheet';
  /** Reports the resolved product so the hosting dialog can title itself. */
  onProductLoaded?: (product: Product) => void;
}

/**
 * Route-level container shared by `/posts/[slug]` and the intercepting modal.
 *
 * Both routes hydrate from the same client-first storage engine, so the feed and
 * the detail surface share one optimistic upvote state and one discussion state.
 */
export function ProductDetailScreen({
  slug,
  variant = 'page',
  onProductLoaded,
}: ProductDetailScreenProps): React.ReactElement {
  const engine = useUpvote({});
  const [users, setUsers] = React.useState<ReadonlyMap<ID, User>>(() => new Map());
  const [hasLoadedUsers, setHasLoadedUsers] = React.useState(false);

  const product = React.useMemo(
    () => engine.products.find((candidate) => candidate.slug === slug) ?? null,
    [engine.products, slug],
  );

  React.useEffect(() => {
    let isActive = true;

    void (async () => {
      try {
        const nextUsers = await getUsersMap();
        if (isActive) setUsers(nextUsers);
      } catch (error) {
        console.warn('[detail] Maker profiles could not be loaded.', error);
      } finally {
        if (isActive) setHasLoadedUsers(true);
      }
    })();

    return () => {
      isActive = false;
    };
  }, []);

  React.useEffect(() => {
    if (product) onProductLoaded?.(product);
  }, [onProductLoaded, product]);

  const comments = useComments({
    productId: product?.id ?? '',
    makerIds: product?.makerIds ?? [],
  });

  if (!product) {
    if (!engine.isReady) {
      return (
        <div className="py-2">
          <ProductDetailSkeleton />
        </div>
      );
    }

    // A read failure is not the same as a missing launch: surface the storage
    // error with a retry instead of claiming the record does not exist.
    if (engine.error) {
      return (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-6 py-12 text-center dark:border-red-500/40 dark:bg-red-500/10">
          <PackageOpen aria-hidden="true" className="h-8 w-8 text-red-500" />
          <div>
            <h1 className="text-base font-bold text-red-800 dark:text-red-200">
              Storage error loading launch
            </h1>
            <p className="mt-1 text-xs text-red-600 dark:text-red-300">{engine.error}</p>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              engine.clearError();
              void engine.refresh();
            }}
          >
            Retry connection
          </Button>
        </div>
      );
    }

    return <LaunchMissingState slug={slug} />;
  }

  const makers = product.makerIds
    .map((makerId) => users.get(makerId))
    .filter((maker): maker is User => Boolean(maker));

  return (
    <ProductDetailView
      product={product}
      makers={hasLoadedUsers ? makers : []}
      hasUpvoted={engine.upvotedIds.has(product.id)}
      isUpvotePending={engine.isPending(product.id)}
      onUpvote={() => engine.toggleUpvote(product.id)}
      variant={variant}
      discussion={
        <CommentTree
          tree={comments.tree}
          commentCount={comments.isLoading ? product.commentCount : comments.totalCount}
          currentUser={comments.currentUser}
          isLoading={comments.isLoading}
          isSubmitting={comments.isSubmitting}
          error={comments.error}
          onClearError={comments.clearError}
          onReply={(parentId, body) => comments.addComment(body, parentId)}
          onUpvote={comments.toggleCommentUpvote}
          isUpvotePending={comments.isUpvotePending}
          isProductMaker={(comment) => comments.isProductMaker(comment)}
        />
      }
    />
  );
}
