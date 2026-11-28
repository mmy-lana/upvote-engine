'use client';

import * as React from 'react';
import { Check, Link2, Share2 } from 'lucide-react';
import { Button, type ButtonSize, type ButtonVariant } from '@/components/atoms/Button';

export interface ShareButtonProps {
  /** Shared title, usually the product name. */
  title: string;
  /** Optional supporting sentence passed to the native share sheet. */
  text?: string;
  /** Absolute URL to share. Defaults to the current location in the browser. */
  url?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  /** Visible label. Set to an empty string for an icon-only control. */
  label?: string;
}

type ShareStatus = 'idle' | 'copied' | 'error';

export function ShareButton({
  title,
  text,
  url,
  variant = 'secondary',
  size = 'md',
  className = '',
  label = 'Share',
}: ShareButtonProps): React.ReactElement {
  const [status, setStatus] = React.useState<ShareStatus>('idle');
  const resetTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const manualCopyRef = React.useRef<HTMLInputElement | null>(null);

  const resolvedUrl = React.useMemo(() => {
    if (url) return url;
    if (typeof window === 'undefined') return '';
    return window.location.href;
  }, [url]);

  const clearTimer = React.useCallback((): void => {
    if (resetTimer.current) {
      clearTimeout(resetTimer.current);
      resetTimer.current = null;
    }
  }, []);

  React.useEffect(() => clearTimer, [clearTimer]);

  const flash = React.useCallback(
    (next: ShareStatus): void => {
      clearTimer();
      setStatus(next);
      resetTimer.current = setTimeout(() => setStatus('idle'), 2_600);
    },
    [clearTimer],
  );

  const copyToClipboard = React.useCallback(
    async (value: string): Promise<boolean> => {
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(value);
          return true;
        }
      } catch {
        // Fall through to the manual-copy affordance below.
      }
      return false;
    },
    [],
  );

  const handleShare = async (): Promise<void> => {
    if (resolvedUrl.length === 0) {
      flash('error');
      return;
    }

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text, url: resolvedUrl });
        return;
      } catch (error) {
        // A user-cancelled share sheet is not a failure worth reporting.
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }

    const didCopy = await copyToClipboard(resolvedUrl);
    flash(didCopy ? 'copied' : 'error');
  };

  const icon =
    status === 'copied' ? (
      <Check aria-hidden="true" className="h-4 w-4" />
    ) : status === 'error' ? (
      <Link2 aria-hidden="true" className="h-4 w-4" />
    ) : (
      <Share2 aria-hidden="true" className="h-4 w-4" />
    );

  return (
    <div className={['relative inline-flex', className].filter(Boolean).join(' ')}>
      <Button
        variant={variant}
        size={size}
        iconLeft={icon}
        onClick={() => {
          void handleShare();
        }}
        aria-live="polite"
      >
        {status === 'copied' ? 'Link copied' : status === 'error' ? 'Copy manually' : label}
      </Button>

      {status === 'error' ? (
        <div className="absolute top-full right-0 z-50 mt-2 w-72 rounded-xl border border-border-light bg-surface-light p-3 shadow-raised animate-fade-in dark:border-border-dark dark:bg-surface-dark">
          <p className="text-xs font-semibold text-ink-light dark:text-ink-dark">
            Copy this link manually
          </p>
          <input
            ref={manualCopyRef}
            readOnly
            value={resolvedUrl}
            aria-label="Shareable link"
            onFocus={(event) => event.currentTarget.select()}
            className="mt-2 h-11 w-full rounded-lg border border-border-light bg-gray-50 px-2 text-xs text-ink-light focus:border-brand-orange focus:ring-2 focus:ring-brand-orange/25 focus:outline-none dark:border-border-dark dark:bg-gray-900 dark:text-ink-dark"
          />
        </div>
      ) : null}
    </div>
  );
}
