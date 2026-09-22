'use client';

import * as React from 'react';
import { Search, X } from 'lucide-react';

export interface SearchInputProps {
  value: string;
  /** Fires on every keystroke. */
  onChange: (value: string) => void;
  /** Fires once typing settles — wire this to expensive feed filtering. */
  onDebouncedChange?: (value: string) => void;
  debounceMs?: number;
  placeholder?: string;
  autoFocus?: boolean;
  /** Binds Cmd/Ctrl+K to focus the field and renders the shortcut cap. */
  enableShortcut?: boolean;
  className?: string;
  ariaLabel?: string;
}

export function SearchInput({
  value,
  onChange,
  onDebouncedChange,
  debounceMs = 250,
  placeholder = 'Search launches, makers and topics…',
  autoFocus = false,
  enableShortcut = false,
  className = '',
  ariaLabel = 'Search launches',
}: SearchInputProps): React.ReactElement {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const isFirstRender = React.useRef(true);
  const debounceTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const onDebouncedChangeRef = React.useRef(onDebouncedChange);

  React.useEffect(() => {
    onDebouncedChangeRef.current = onDebouncedChange;
  }, [onDebouncedChange]);

  // Debounce the settled value without re-subscribing on every keystroke.
  React.useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return undefined;
    }

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      onDebouncedChangeRef.current?.(value);
      debounceTimerRef.current = null;
    }, debounceMs);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [value, debounceMs]);

  React.useEffect(() => {
    if (!enableShortcut) return undefined;

    const handleKeyDown = (event: KeyboardEvent): void => {
      const isShortcut = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
      if (!isShortcut) return;

      event.preventDefault();
      inputRef.current?.focus();
      inputRef.current?.select();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enableShortcut]);

  const handleClear = (): void => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    onChange('');
    onDebouncedChangeRef.current?.('');
    inputRef.current?.focus();
  };

  return (
    <div className={['relative flex w-full items-center', className].filter(Boolean).join(' ')}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3 h-4 w-4 text-gray-400"
      />

      <input
        ref={inputRef}
        type="search"
        value={value}
        autoFocus={autoFocus}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            if (value.length > 0) {
              handleClear();
            } else {
              inputRef.current?.blur();
            }
          }
        }}
        placeholder={placeholder}
        aria-label={ariaLabel}
        enterKeyHint="search"
        className="h-11 w-full rounded-lg border border-border-light bg-surface-light pr-16 pl-9 text-base sm:text-sm text-ink-light transition-colors duration-150 placeholder:text-gray-400 hover:border-gray-300 focus:border-brand-orange focus:ring-2 focus:ring-brand-orange/25 focus:outline-none dark:border-border-dark dark:bg-surface-dark dark:text-ink-dark dark:placeholder:text-gray-500 dark:hover:border-gray-600 dark:focus:border-brand-orange [&::-webkit-search-cancel-button]:appearance-none"
      />

      <div className="absolute right-2 flex items-center gap-1">
        {value.length > 0 ? (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            className="inline-flex h-11 w-11 items-center justify-center rounded-md text-gray-400 transition-colors duration-150 hover:bg-gray-100 hover:text-ink-light sm:h-8 sm:w-8 dark:hover:bg-gray-800 dark:hover:text-ink-dark"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        ) : null}

        {enableShortcut && value.length === 0 ? (
          <kbd
            aria-hidden="true"
            className="hidden items-center gap-0.5 rounded border border-border-light bg-gray-50 px-1.5 py-0.5 text-[10px] font-semibold text-ink-muted-light sm:inline-flex dark:border-border-dark dark:bg-gray-800 dark:text-ink-muted-dark"
          >
            ⌘K
          </kbd>
        ) : null}
      </div>
    </div>
  );
}
