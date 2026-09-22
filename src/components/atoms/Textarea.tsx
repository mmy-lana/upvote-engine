'use client';

import * as React from 'react';
import type { FieldSize } from './Input';

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string | null;
  hint?: string;
  size?: FieldSize;
  /** Grows the field with its content up to `maxRows`. */
  autoResize?: boolean;
  maxRows?: number;
  /** Renders a live `used / max` counter when `maxLength` is set. */
  showCounter?: boolean;
  containerClassName?: string;
}

const SIZE_STYLES: Record<FieldSize, string> = {
  sm: 'min-h-[72px] text-base sm:text-xs',
  md: 'min-h-[104px] text-base sm:text-sm',
  lg: 'min-h-[136px] text-base',
};

const BASE_FIELD_STYLES =
  'w-full resize-y rounded-lg border bg-surface-light px-3 py-2.5 leading-relaxed text-ink-light placeholder:text-gray-400 transition-colors duration-150 focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-surface-dark dark:text-ink-dark dark:placeholder:text-gray-500';

const DEFAULT_BORDER =
  'border-border-light hover:border-gray-300 focus:border-brand-orange focus:ring-brand-orange/25 dark:border-border-dark dark:hover:border-gray-600 dark:focus:border-brand-orange';

const ERROR_BORDER =
  'border-red-400 hover:border-red-400 focus:border-red-500 focus:ring-red-500/25 dark:border-red-500/70';

const LINE_HEIGHT_PX = 22;

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea(
    {
      label,
      error = null,
      hint,
      size = 'md',
      autoResize = false,
      maxRows = 12,
      showCounter = false,
      containerClassName = '',
      className = '',
      id,
      required,
      rows = 4,
      maxLength,
      value,
      onChange,
      'aria-describedby': ariaDescribedBy,
      ...rest
    },
    forwardedRef,
  ) {
    const generatedId = React.useId();
    const textareaId = id ?? `textarea-${generatedId}`;
    const errorId = `${textareaId}-error`;
    const hintId = `${textareaId}-hint`;
    const hasError = typeof error === 'string' && error.length > 0;

    const innerRef = React.useRef<HTMLTextAreaElement | null>(null);

    const setRefs = React.useCallback(
      (node: HTMLTextAreaElement | null): void => {
        innerRef.current = node;
        if (typeof forwardedRef === 'function') forwardedRef(node);
        else if (forwardedRef) forwardedRef.current = node;
      },
      [forwardedRef],
    );

    const resize = React.useCallback((): void => {
      const node = innerRef.current;
      if (!node || !autoResize) return;

      node.style.height = 'auto';
      const maxHeight = maxRows * LINE_HEIGHT_PX + 24;
      node.style.height = `${Math.min(node.scrollHeight, maxHeight)}px`;
      node.style.overflowY = node.scrollHeight > maxHeight ? 'auto' : 'hidden';
    }, [autoResize, maxRows]);

    React.useEffect(() => {
      resize();
    }, [resize, value]);

    const describedBy = [
      hasError ? errorId : null,
      hint ? hintId : null,
      ariaDescribedBy ?? null,
    ]
      .filter(Boolean)
      .join(' ');

    const usedLength = typeof value === 'string' ? value.length : 0;

    return (
      <div className={`flex w-full flex-col gap-1.5 ${containerClassName}`}>
        {label ? (
          <label
            htmlFor={textareaId}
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

        <textarea
          {...rest}
          ref={setRefs}
          id={textareaId}
          rows={rows}
          required={required}
          maxLength={maxLength}
          value={value}
          aria-invalid={hasError || undefined}
          aria-describedby={describedBy.length > 0 ? describedBy : undefined}
          onChange={(event) => {
            onChange?.(event);
            resize();
          }}
          className={[
            BASE_FIELD_STYLES,
            SIZE_STYLES[size],
            hasError ? ERROR_BORDER : DEFAULT_BORDER,
            autoResize ? 'resize-none' : '',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
        />

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            {hasError ? (
              <p
                id={errorId}
                role="alert"
                className="text-xs font-medium text-red-600 dark:text-red-400"
              >
                {error}
              </p>
            ) : hint ? (
              <p id={hintId} className="text-xs text-ink-muted-light dark:text-ink-muted-dark">
                {hint}
              </p>
            ) : null}
          </div>

          {showCounter && typeof maxLength === 'number' ? (
            <p
              aria-live="polite"
              className={`shrink-0 text-xs tabular-nums ${
                usedLength >= maxLength
                  ? 'font-semibold text-red-600 dark:text-red-400'
                  : 'text-ink-muted-light dark:text-ink-muted-dark'
              }`}
            >
              {usedLength} / {maxLength}
            </p>
          ) : null}
        </div>
      </div>
    );
  },
);
