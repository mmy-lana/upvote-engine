'use client';

import * as React from 'react';
import {
  BarChart3,
  Code2,
  Palette,
  Sparkles,
  Square,
  Terminal,
  Timer,
  type LucideIcon,
} from 'lucide-react';
import type { Topic, TopicCategory } from '@/types';

export type TopicFilterValue = TopicCategory | 'all';

export interface TopicPillListProps {
  topics: readonly Topic[];
  selected: TopicFilterValue;
  onSelect: (value: TopicFilterValue) => void;
  /** Optional per-topic launch counts rendered beside the label. */
  counts?: Partial<Record<string, number>>;
  /** Renders the leading "All" pill. Defaults to true. */
  includeAll?: boolean;
  className?: string;
  ariaLabel?: string;
}

/** Maps the seed `Topic.iconName` values onto concrete Lucide components. */
export const TOPIC_ICONS: Readonly<Record<string, LucideIcon>> = {
  Sparkles,
  Terminal,
  Timer,
  Palette,
  Code2,
  BarChart3,
  Square,
};

export function getTopicIcon(iconName: string): LucideIcon {
  return TOPIC_ICONS[iconName] ?? Square;
}

const BASE_PILL =
  'inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/40 sm:px-3';

const SELECTED_PILL = 'border-brand-orange bg-brand-orange text-white';

const IDLE_PILL =
  'border-border-light bg-surface-light text-ink-muted-light hover:border-gray-300 hover:text-ink-light dark:border-border-dark dark:bg-surface-dark dark:text-ink-muted-dark dark:hover:border-gray-600 dark:hover:text-ink-dark';

export function TopicPillList({
  topics,
  selected,
  onSelect,
  counts,
  includeAll = true,
  className = '',
  ariaLabel = 'Filter launches by topic',
}: TopicPillListProps): React.ReactElement {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={[
        'scrollbar-none -mx-1 flex items-center gap-2 overflow-x-auto px-1 py-1 touch-pan-x',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {includeAll ? (
        <button
          type="button"
          onClick={() => onSelect('all')}
          aria-pressed={selected === 'all'}
          className={`${BASE_PILL} ${selected === 'all' ? SELECTED_PILL : IDLE_PILL}`}
        >
          All
        </button>
      ) : null}

      {topics.map((topic) => {
        const Icon = getTopicIcon(topic.iconName);
        const isSelected = selected === topic.slug;
        const count = counts?.[topic.slug];

        return (
          <button
            key={topic.id}
            type="button"
            onClick={() => onSelect(topic.slug as TopicFilterValue)}
            aria-pressed={isSelected}
            title={topic.description}
            className={`${BASE_PILL} ${isSelected ? SELECTED_PILL : IDLE_PILL}`}
          >
            <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            <span className="whitespace-nowrap">{topic.name}</span>
            {typeof count === 'number' ? (
              <span className="tabular-nums opacity-70">{count}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
