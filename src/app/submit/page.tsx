'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Info, Rocket } from 'lucide-react';
import { SubmissionForm } from '@/components/organisms/SubmissionForm';

export default function SubmitPage(): React.ReactElement {
  const router = useRouter();

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6 pb-32">
      <header className="mb-6 flex flex-col gap-2">
        <h1 className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-ink-light sm:text-2xl dark:text-ink-dark">
          <Rocket aria-hidden="true" className="h-5 w-5 text-brand-orange" />
          Launch your product
        </h1>
        <p className="text-sm text-ink-muted-light dark:text-ink-muted-dark">
          Launches are ranked by upvotes and discussion. Everything you write here is stored
          on this device, so you can publish, vote and comment without an account.
        </p>

        <p className="flex items-start gap-2 rounded-lg border border-border-light bg-surface-light px-3 py-2 text-xs text-ink-muted-light dark:border-border-dark dark:bg-surface-dark dark:text-ink-muted-dark">
          <Info aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Your submission appears instantly at the top of the Today leaderboard and can be
            opened at a shareable <code className="font-mono">/posts/…</code> URL.
          </span>
        </p>
      </header>

      <SubmissionForm
        onSubmitted={() => {
          window.scrollTo({ top: 0, behavior: 'smooth' });
          router.prefetch('/');
        }}
      />
    </main>
  );
}
