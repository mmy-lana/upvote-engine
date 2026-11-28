import * as React from 'react';
import { Info } from 'lucide-react';

export interface DemoDataNoticeProps {
  className?: string;
}

/**
 * Persistent sample-data disclosure (CONTENT-001). Every feed and detail
 * surface states up front that the community shown here is fabricated demo
 * content stored in the browser, so a first-time visitor sees explicit sample
 * labeling without reading the source: the launches, makers, comments and
 * vote counts are fictional.
 */
export function DemoDataNotice({ className = '' }: DemoDataNoticeProps): React.ReactElement {
  return (
    <p
      role="note"
      aria-label="Demo data disclosure"
      className={[
        'flex items-start gap-2 rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-100',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <Info aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>
        <strong className="font-semibold">Demo data</strong> — sample launches &amp; votes stored
        locally. Makers, comments and vote counts are fictional.
      </span>
    </p>
  );
}
