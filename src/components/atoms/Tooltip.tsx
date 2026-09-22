'use client';

import * as React from 'react';

export type TooltipSide = 'top' | 'bottom';

export interface TooltipProps {
  /** Tooltip body. Keep it short — it is supplementary, never the only label. */
  content: React.ReactNode;
  /** Optional keyboard shortcut hint rendered as a key cap. */
  shortcut?: string;
  side?: TooltipSide;
  /** Delay before the tooltip appears on hover, in milliseconds. */
  delayMs?: number;
  /** Wrapper class — the tooltip is positioned relative to this element. */
  className?: string;
  children: React.ReactNode;
}

const SIDE_STYLES: Record<TooltipSide, string> = {
  top: 'bottom-full left-1/2 mb-2 -translate-x-1/2',
  bottom: 'top-full left-1/2 mt-2 -translate-x-1/2',
};

export function Tooltip({
  content,
  shortcut,
  side = 'top',
  delayMs = 150,
  className = '',
  children,
}: TooltipProps): React.ReactElement {
  const [isVisible, setIsVisible] = React.useState(false);
  const timeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const tooltipId = React.useId();

  const clearTimer = React.useCallback((): void => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const show = React.useCallback(
    (immediately: boolean): void => {
      clearTimer();
      if (immediately) {
        setIsVisible(true);
        return;
      }
      timeoutRef.current = setTimeout(() => setIsVisible(true), delayMs);
    },
    [clearTimer, delayMs],
  );

  const hide = React.useCallback((): void => {
    clearTimer();
    setIsVisible(false);
  }, [clearTimer]);

  React.useEffect(() => clearTimer, [clearTimer]);

  React.useEffect(() => {
    if (!isVisible) return undefined;

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') hide();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hide, isVisible]);

  return (
    <span
      className={`relative inline-flex ${className}`}
      onMouseEnter={() => show(false)}
      onMouseLeave={hide}
      onFocus={() => show(true)}
      onBlur={hide}
      aria-describedby={isVisible ? tooltipId : undefined}
    >
      {children}

      {isVisible ? (
        <span
          role="tooltip"
          id={tooltipId}
          className={`pointer-events-none absolute z-[60] flex items-center gap-1.5 whitespace-nowrap rounded-md bg-gray-900 px-2 py-1 text-[11px] font-medium text-white shadow-lg animate-fade-in dark:bg-gray-700 ${SIDE_STYLES[side]}`}
        >
          {content}
          {shortcut ? (
            <kbd className="rounded border border-white/25 bg-white/10 px-1 py-px font-sans text-[10px] leading-none">
              {shortcut}
            </kbd>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}
