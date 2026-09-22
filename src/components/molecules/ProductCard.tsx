'use client';

import * as React from 'react';
import Link from 'next/link';
import { MessageSquare } from 'lucide-react';
import type { ID, Product } from '@/types';
import { UpvoteButton } from '@/components/atoms/UpvoteButton';
import { Badge } from '@/components/atoms/Badge';
import { RemoteImage } from '@/components/atoms/RemoteImage';
import { getFallbackColor, getInitials } from '@/components/atoms/Avatar';
import { formatCommentCount } from '@/lib/utils/formatting';

export interface ProductCardProps {
  product: Product;
  hasUpvoted: boolean;
  /** Toggles the upvote for this product only — never navigates. */
  onUpvote: (productId: ID) => void;
  /** True while the optimistic mutation for this product is in flight. */
  isUpvotePending?: boolean;
  /** 1-based rank inside the launch day, rendered as an orange pill. */
  rank?: number;
  /** Opt the logo into eager loading for above-the-fold rows. */
  priority?: boolean;
  className?: string;
}

function topicLabel(topic: string): string {
  return topic.replace(/-/g, ' ');
}

export function ProductCard({
  product,
  hasUpvoted,
  onUpvote,
  isUpvotePending = false,
  rank,
  priority = false,
  className = '',
}: ProductCardProps): React.ReactElement {
  const [logoFailed, setLogoFailed] = React.useState(false);

  React.useEffect(() => {
    setLogoFailed(false);
  }, [product.logoUrl]);

  // Stored records are not re-validated on read, so topic access is guarded.
  const topics = Array.isArray(product.topics) ? product.topics : [];
  const primaryTopic = topics[0];
  const secondaryTopics = topics.slice(1);

  const upvoteCommon = {
    count: product.upvoteCount,
    hasUpvoted,
    isPending: isUpvotePending,
    onUpvote: () => onUpvote(product.id),
  };

  return (
    <article
      className={[
        'group relative flex items-center gap-3 rounded-xl border border-border-light bg-surface-light p-3 transition-[border-color,box-shadow] duration-150 hover:border-gray-300 hover:shadow-card sm:gap-4 sm:p-4 dark:border-border-dark dark:bg-surface-dark dark:hover:border-gray-600',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* Whole-card navigation target. Sits behind the content so the upvote
          control and comment link stay independently clickable. */}
      <Link
        href={`/posts/${product.slug}`}
        aria-label={`Open ${product.name}: ${product.tagline}`}
        className="absolute inset-0 z-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/40"
      />

      {/* Desktop / tablet: classic left-side chevron column. */}
      <div className="relative z-10 hidden shrink-0 md:flex md:items-center">
        <UpvoteButton orientation="vertical" size="md" {...upvoteCommon} />
      </div>

      <div className="pointer-events-none relative z-10 flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-border-light bg-gray-50 sm:h-14 sm:w-14 dark:border-border-dark dark:bg-gray-900">
          {logoFailed ? (
            <span
              aria-hidden="true"
              style={{ backgroundColor: getFallbackColor(product.name) }}
              className="flex h-full w-full items-center justify-center text-sm font-bold text-white"
            >
              {getInitials(product.name)}
            </span>
          ) : (
            <RemoteImage
              src={product.logoUrl}
              alt=""
              aria-hidden="true"
              fill
              priority={priority}
              sizes="(max-width: 640px) 48px, 56px"
              onError={() => setLogoFailed(true)}
              className="object-cover transition-transform duration-200 group-hover:scale-105"
            />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-bold text-ink-light transition-colors duration-150 group-hover:text-brand-orange sm:text-base dark:text-ink-dark">
              {product.name}
            </h3>

            {typeof rank === 'number' ? (
              <Badge variant="rank" size="sm" className="shrink-0 tabular-nums">
                #{rank}
              </Badge>
            ) : null}

            {primaryTopic ? (
              <Badge
                variant="topic"
                size="sm"
                className="hidden shrink-0 capitalize min-[430px]:inline-flex lg:hidden"
              >
                {topicLabel(primaryTopic)}
              </Badge>
            ) : null}
          </div>

          <p className="mt-0.5 line-clamp-1 text-xs text-ink-muted-light sm:text-sm dark:text-ink-muted-dark">
            {product.tagline}
          </p>

          <div className="mt-1.5 flex items-center gap-3 text-xs text-gray-400">
            <Link
              href={`/posts/${product.slug}#comments`}
              aria-label={`${formatCommentCount(product.commentCount)} for ${product.name}`}
              className="pointer-events-auto relative z-10 inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded px-1 transition-colors duration-150 hover:text-ink-light dark:hover:text-ink-dark"
            >
              <MessageSquare aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              <span className="tabular-nums">{product.commentCount}</span>
            </Link>

            {secondaryTopics.map((topic) => (
              <span key={topic} className="hidden lg:inline-flex">
                <Badge variant="topic" size="sm" className="capitalize">
                  {topicLabel(topic)}
                </Badge>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Mobile: right-side horizontal pill that clears the 44x44px touch target. */}
      <div className="relative z-10 flex shrink-0 items-center md:hidden">
        <UpvoteButton orientation="horizontal" size="md" {...upvoteCommon} />
      </div>
    </article>
  );
}
