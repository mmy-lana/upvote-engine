import * as React from 'react';

export interface MainFeedLayoutProps {
  /** Feed column. */
  children: React.ReactNode;
  /** Secondary column: trends, makers, launch promo. */
  sidebar: React.ReactNode;
  className?: string;
}

/**
 * Two-column desktop layout (feed ≈70%, sidebar ≈30%) that collapses to a single
 * column on phones and tablets, with the sidebar dropping below the feed. The
 * extra bottom padding keeps the fixed mobile tab bar from covering content.
 */
export function MainFeedLayout({
  children,
  sidebar,
  className = '',
}: MainFeedLayoutProps): React.ReactElement {
  return (
    <div
      className={[
        'mx-auto grid w-full max-w-[1200px] grid-cols-1 gap-6 px-4 py-6 pb-28 lg:grid-cols-[minmax(0,1fr)_320px] lg:pb-10 xl:grid-cols-[minmax(0,1fr)_360px]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="min-w-0">{children}</div>
      <div className="min-w-0">{sidebar}</div>
    </div>
  );
}
