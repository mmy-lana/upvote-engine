'use client';

import * as React from 'react';
import { X } from 'lucide-react';

export interface DetailModalSheetProps {
  children: React.ReactNode;
  /** Accessible dialog name, usually the product name. */
  label: string;
  /** Invoked by the close button, the backdrop and the Escape key. */
  onClose: () => void;
  className?: string;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/**
 * Number of mounted dialogs holding the scroll lock. Stacked or successively
 * swapped dialogs share one `body` element, so an unmounting dialog must not
 * release the lock while another one is still open.
 */
let activeModalLockCount = 0;

/**
 * Hybrid detail surface: a centred dialog from the `sm` breakpoint up and a
 * slide-over bottom sheet on phones. Handles scroll locking, initial focus,
 * Escape dismissal and a Tab focus trap.
 */
export function DetailModalSheet({
  children,
  label,
  onClose,
  className = '',
}: DetailModalSheetProps): React.ReactElement {
  const panelRef = React.useRef<HTMLDivElement | null>(null);
  const titleId = React.useId();

  React.useEffect(() => {
    activeModalLockCount += 1;
    if (activeModalLockCount === 1) {
      // Compensate for the disappearing scrollbar so locking the body does not
      // shift the whole page sideways on desktop.
      const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
      if (scrollbarWidth > 0) {
        document.body.style.paddingRight = `${scrollbarWidth}px`;
      }
      document.body.style.overflow = 'hidden';
    }

    const panel = panelRef.current;
    const firstFocusable = panel?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
    (firstFocusable ?? panel)?.focus();

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
        return;
      }

      if (event.key !== 'Tab' || !panel) return;

      const focusable = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (element) => element.offsetParent !== null || element === document.activeElement,
      );
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && (active === first || active === panel)) {
        event.preventDefault();
        last.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      activeModalLockCount = Math.max(0, activeModalLockCount - 1);
      if (activeModalLockCount === 0) {
        document.body.style.overflow = '';
        document.body.style.paddingRight = '';
      }
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-sm animate-fade-in sm:items-center sm:p-6"
      onClick={onClose}
      role="presentation"
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        className={[
          'flex max-h-[95vh] w-full flex-col overflow-hidden rounded-t-2xl border border-border-light bg-surface-light shadow-raised animate-sheet-up focus-visible:outline-none sm:max-h-[90vh] sm:max-w-[640px] sm:rounded-2xl sm:animate-modal-in lg:max-w-[840px] 2xl:max-w-[960px] dark:border-border-dark dark:bg-surface-dark',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div className="flex items-center justify-between gap-3 border-b border-border-light px-4 py-3 dark:border-border-dark">
          <p
            id={titleId}
            className="min-w-0 flex-1 truncate text-sm font-bold text-ink-light dark:text-ink-dark"
          >
            {label}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-ink-muted-light transition-colors duration-150 hover:bg-gray-100 hover:text-ink-light sm:h-9 sm:w-9 dark:text-ink-muted-dark dark:hover:bg-gray-800 dark:hover:text-ink-dark"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 pb-24 sm:pb-6">
          {children}
        </div>
      </div>
    </div>
  );
}
