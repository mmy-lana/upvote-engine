'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight, ImageOff, Maximize2, X } from 'lucide-react';
import type { ProductMedia } from '@/types';
import { RemoteImage } from '@/components/atoms/RemoteImage';

export interface MediaGalleryProps {
  media: readonly ProductMedia[];
  productName: string;
  className?: string;
}

export function MediaGallery({
  media,
  productName,
  className = '',
}: MediaGalleryProps): React.ReactElement {
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = React.useState(false);
  const [failedIds, setFailedIds] = React.useState<ReadonlySet<string>>(new Set());
  const dialogRef = React.useRef<HTMLDivElement | null>(null);
  const touchStartX = React.useRef<number | null>(null);
  const touchStartY = React.useRef<number | null>(null);

  const slideCount = media.length;
  const activeMedia = media[Math.min(activeIndex, Math.max(0, slideCount - 1))];

  const goTo = React.useCallback(
    (index: number): void => {
      if (slideCount === 0) return;
      setActiveIndex(((index % slideCount) + slideCount) % slideCount);
    },
    [slideCount],
  );

  // Lock background scroll and trap Escape/arrow keys while the lightbox is open.
  React.useEffect(() => {
    if (!isLightboxOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setIsLightboxOpen(false);
      if (event.key === 'ArrowRight') goTo(activeIndex + 1);
      if (event.key === 'ArrowLeft') goTo(activeIndex - 1);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [activeIndex, goTo, isLightboxOpen]);

  if (slideCount === 0 || !activeMedia) {
    return (
      <div
        className={[
          'flex aspect-[16/9] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border-light bg-gray-50 text-center dark:border-border-dark dark:bg-gray-900/40',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <ImageOff aria-hidden="true" className="h-6 w-6 text-gray-400" />
        <p className="text-xs font-medium text-ink-muted-light dark:text-ink-muted-dark">
          No screenshots were provided for {productName}.
        </p>
      </div>
    );
  }

  const isFailed = failedIds.has(activeMedia.id);

  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>): void => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
    touchStartY.current = event.touches[0]?.clientY ?? null;
  };

  const handleTouchEnd = (event: React.TouchEvent<HTMLDivElement>): void => {
    const startX = touchStartX.current;
    const startY = touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;
    if (startX === null || startY === null) return;

    const endX = event.changedTouches[0]?.clientX ?? startX;
    const endY = event.changedTouches[0]?.clientY ?? startY;
    const deltaX = endX - startX;
    const deltaY = endY - startY;

    // Ignore gestures that are primarily vertical: a thumb scroll that drifts a
    // little sideways must scroll the page, not advance the carousel.
    if (Math.abs(deltaY) > Math.abs(deltaX)) return;
    if (Math.abs(deltaX) < 48) return;

    goTo(deltaX < 0 ? activeIndex + 1 : activeIndex - 1);
  };

  return (
    <div className={['flex flex-col gap-3', className].filter(Boolean).join(' ')}>
      <div
        role="group"
        aria-label={`${productName} screenshots`}
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') {
            event.preventDefault();
            goTo(activeIndex + 1);
          }
          if (event.key === 'ArrowLeft') {
            event.preventDefault();
            goTo(activeIndex - 1);
          }
        }}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-border-light bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/40 dark:border-border-dark dark:bg-gray-900"
      >
        {isFailed ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2">
            <ImageOff aria-hidden="true" className="h-6 w-6 text-gray-400" />
            <p className="text-xs font-medium text-ink-muted-light dark:text-ink-muted-dark">
              This screenshot could not be loaded.
            </p>
          </div>
        ) : (
          <RemoteImage
            src={activeMedia.url}
            alt={activeMedia.altText}
            fill
            priority={activeIndex === 0}
            sizes="(max-width: 767px) 100vw, (max-width: 1439px) 60vw, 720px"
            onError={() =>
              setFailedIds((previous) => new Set(previous).add(activeMedia.id))
            }
            className="object-cover"
          />
        )}

        {slideCount > 1 ? (
          <>
            <button
              type="button"
              onClick={() => goTo(activeIndex - 1)}
              aria-label="Previous screenshot"
              className="absolute top-1/2 left-2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/50 text-white backdrop-blur transition-colors duration-150 hover:bg-black/70 sm:inline-flex"
            >
              <ChevronLeft aria-hidden="true" className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => goTo(activeIndex + 1)}
              aria-label="Next screenshot"
              className="absolute top-1/2 right-2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/50 text-white backdrop-blur transition-colors duration-150 hover:bg-black/70 sm:inline-flex"
            >
              <ChevronRight aria-hidden="true" className="h-5 w-5" />
            </button>
            <p className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white tabular-nums sm:hidden">
              {activeIndex + 1} / {slideCount}
            </p>
          </>
        ) : null}

        <button
          type="button"
          onClick={() => setIsLightboxOpen(true)}
          aria-label={`Open ${activeMedia.altText} at full size`}
          className="absolute right-2 bottom-2 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/50 text-white backdrop-blur transition-colors duration-150 hover:bg-black/70 sm:h-9 sm:w-9"
        >
          <Maximize2 aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>

      {slideCount > 1 ? (
        <div className="scrollbar-none flex items-center gap-2 overflow-x-auto pb-1">
          {media.map((item, index) => {
            const isActive = index === activeIndex;
            const thumbFailed = failedIds.has(item.id);

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => goTo(index)}
                aria-label={`Show screenshot ${index + 1}: ${item.altText}`}
                aria-current={isActive}
                className={[
                  'relative h-14 w-24 shrink-0 overflow-hidden rounded-lg border transition-[border-color,opacity] duration-150',
                  isActive
                    ? 'border-brand-orange opacity-100'
                    : 'border-border-light opacity-70 hover:opacity-100 dark:border-border-dark',
                ].join(' ')}
              >
                {thumbFailed ? (
                  <span className="flex h-full w-full items-center justify-center bg-gray-100 dark:bg-gray-800">
                    <ImageOff aria-hidden="true" className="h-4 w-4 text-gray-400" />
                  </span>
                ) : (
                  <RemoteImage
                    src={item.thumbnailUrl}
                    alt=""
                    aria-hidden="true"
                    fill
                    sizes="96px"
                    onError={() =>
                      setFailedIds((previous) => new Set(previous).add(item.id))
                    }
                    className="object-cover"
                  />
                )}
              </button>
            );
          })}
        </div>
      ) : null}

      {isLightboxOpen ? (
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label={`${productName} screenshot ${activeIndex + 1} of ${slideCount}`}
          tabIndex={-1}
          onClick={() => setIsLightboxOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 animate-fade-in focus-visible:outline-none"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="relative max-h-full w-full max-w-5xl"
          >
            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl bg-black">
              <RemoteImage
                src={activeMedia.url}
                alt={activeMedia.altText}
                fill
                sizes="100vw"
                className="object-contain"
              />
            </div>

            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="min-w-0 flex-1 truncate text-xs text-white/80">
                {activeMedia.altText}
              </p>

              {slideCount > 1 ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => goTo(activeIndex - 1)}
                    aria-label="Previous screenshot"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors duration-150 hover:bg-white/20"
                  >
                    <ChevronLeft aria-hidden="true" className="h-5 w-5" />
                  </button>
                  <span className="text-xs font-semibold text-white tabular-nums">
                    {activeIndex + 1} / {slideCount}
                  </span>
                  <button
                    type="button"
                    onClick={() => goTo(activeIndex + 1)}
                    aria-label="Next screenshot"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors duration-150 hover:bg-white/20"
                  >
                    <ChevronRight aria-hidden="true" className="h-5 w-5" />
                  </button>
                </div>
              ) : null}
            </div>

            <button
              type="button"
              onClick={() => setIsLightboxOpen(false)}
              aria-label="Close full-size preview"
              className="absolute -top-12 right-0 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors duration-150 hover:bg-white/20"
            >
              <X aria-hidden="true" className="h-5 w-5" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
