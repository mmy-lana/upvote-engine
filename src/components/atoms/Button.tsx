'use client';

import * as React from 'react';
import { LoaderCircle } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Visual treatment. Defaults to the signature orange `primary`. */
  variant?: ButtonVariant;
  /**
   * `sm` is desktop density (36px). `md` (44px) and `lg` (48px) satisfy the
   * 44x44px minimum touch target on mobile viewports.
   */
  size?: ButtonSize;
  /** Shows a spinner, blocks interaction and announces busy state. */
  isLoading?: boolean;
  /** Screen-reader label while loading. Defaults to "Working…". */
  loadingLabel?: string;
  iconLeft?: React.ReactNode;
  iconRight?: React.ReactNode;
  fullWidth?: boolean;
}

const BASE_STYLES =
  'relative inline-flex select-none items-center justify-center whitespace-nowrap rounded-lg font-semibold transition-[background-color,border-color,color,box-shadow,transform] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/40 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas-light dark:focus-visible:ring-offset-canvas-dark';

const VARIANT_STYLES: Record<ButtonVariant, string> = {
  primary:
    'bg-brand-orange text-white shadow-sm hover:bg-brand-hover border border-transparent',
  secondary:
    'border border-border-light bg-surface-light text-ink-light hover:border-gray-300 hover:bg-gray-50 dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark dark:hover:border-gray-600 dark:hover:bg-gray-800',
  ghost:
    'border border-transparent bg-transparent text-ink-muted-light hover:bg-gray-100 hover:text-ink-light dark:text-ink-muted-dark dark:hover:bg-gray-800 dark:hover:text-ink-dark',
  danger:
    'border border-transparent bg-red-600 text-white shadow-sm hover:bg-red-700 dark:bg-red-600 dark:hover:bg-red-500',
};

const SIZE_STYLES: Record<ButtonSize, string> = {
  sm: 'h-11 min-w-[44px] gap-1.5 px-3 text-xs',
  md: 'h-11 gap-2 px-4 text-sm',
  lg: 'h-12 gap-2.5 px-5 text-base',
};

const SPINNER_SIZE: Record<ButtonSize, number> = { sm: 14, md: 16, lg: 18 };

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    isLoading = false,
    loadingLabel = 'Working…',
    iconLeft,
    iconRight,
    fullWidth = false,
    className = '',
    type = 'button',
    disabled,
    children,
    ...rest
  },
  ref,
) {
  const isDisabled = disabled === true || isLoading;

  return (
    <button
      {...rest}
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={isLoading || undefined}
      className={[
        BASE_STYLES,
        VARIANT_STYLES[variant],
        SIZE_STYLES[size],
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {isLoading ? (
        <LoaderCircle
          aria-hidden="true"
          size={SPINNER_SIZE[size]}
          className="animate-spin"
        />
      ) : (
        iconLeft
      )}

      {isLoading ? <span>{loadingLabel}</span> : children}

      {!isLoading && iconRight ? (
        <span aria-hidden="true" className="shrink-0">
          {iconRight}
        </span>
      ) : null}
    </button>
  );
});
