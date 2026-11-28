'use client';

import * as React from 'react';

export type FieldSize = 'sm' | 'md' | 'lg';

export interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string;
  /** Validation message — switches the field into its error state. */
  error?: string | null;
  hint?: string;
  leftIcon?: React.ReactNode;
  rightSlot?: React.ReactNode;
  size?: FieldSize;
  containerClassName?: string;
}

const SIZE_STYLES: Record<FieldSize, string> = {
  sm: 'h-11 text-base sm:text-xs',
  md: 'h-11 text-base sm:text-sm',
  lg: 'h-12 text-base',
};

const BASE_FIELD_STYLES =
  'w-full rounded-lg border bg-surface-light text-ink-light placeholder:text-gray-400 transition-colors duration-150 focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-surface-dark dark:text-ink-dark dark:placeholder:text-gray-500';

const DEFAULT_BORDER =
  'border-border-light hover:border-gray-300 focus:border-brand-orange focus:ring-brand-orange/25 dark:border-border-dark dark:hover:border-gray-600 dark:focus:border-brand-orange';

const ERROR_BORDER =
  'border-red-400 hover:border-red-400 focus:border-red-500 focus:ring-red-500/25 dark:border-red-500/70';

export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    label,
    error = null,
    hint,
    leftIcon,
    rightSlot,
    size = 'md',
    containerClassName = '',
    className = '',
    id,
    required,
    'aria-describedby': ariaDescribedBy,
    ...rest
  },
  ref,
) {
  const generatedId = React.useId();
  const inputId = id ?? `input-${generatedId}`;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;
  const hasError = typeof error === 'string' && error.length > 0;

  const describedBy = [
    hasError ? errorId : null,
    hint ? hintId : null,
    ariaDescribedBy ?? null,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={`flex w-full flex-col gap-1.5 ${containerClassName}`}>
      {label ? (
        <label
          htmlFor={inputId}
          className="text-xs font-semibold text-ink-light dark:text-ink-dark"
        >
          {label}
          {required ? (
            <span aria-hidden="true" className="ml-0.5 text-brand-orange">
              *
            </span>
          ) : null}
        </label>
      ) : null}

      <div className="relative flex items-center">
        {leftIcon ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-3 flex items-center text-gray-400"
          >
            {leftIcon}
          </span>
        ) : null}

        <input
          {...rest}
          ref={ref}
          id={inputId}
          required={required}
          aria-invalid={hasError || undefined}
          aria-describedby={describedBy.length > 0 ? describedBy : undefined}
          className={[
            BASE_FIELD_STYLES,
            SIZE_STYLES[size],
            hasError ? ERROR_BORDER : DEFAULT_BORDER,
            leftIcon ? 'pl-9' : 'pl-3',
            rightSlot ? 'pr-10' : 'pr-3',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
        />

        {rightSlot ? (
          <span className="absolute right-2 flex items-center">{rightSlot}</span>
        ) : null}
      </div>

      {hasError ? (
        <p id={errorId} role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}

      {hint && !hasError ? (
        <p id={hintId} className="text-xs text-ink-muted-light dark:text-ink-muted-dark">
          {hint}
        </p>
      ) : null}
    </div>
  );
});
