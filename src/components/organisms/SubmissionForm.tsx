'use client';

import * as React from 'react';
import Link from 'next/link';
import { CheckCircle2, ImageOff, Info, Sparkles } from 'lucide-react';
import type { Product, ProductSubmissionField, TopicCategory, User } from '@/types';
import { Badge } from '@/components/atoms/Badge';
import { Button } from '@/components/atoms/Button';
import { Input } from '@/components/atoms/Input';
import { RemoteImage } from '@/components/atoms/RemoteImage';
import { Textarea } from '@/components/atoms/Textarea';
import { UpvoteButton } from '@/components/atoms/UpvoteButton';
import { useProductSubmission } from '@/hooks/useProductSubmission';
import { getUsers } from '@/lib/db/repository';
import { CURRENT_USER_ID, initialTopics } from '@/lib/db/seed-data';
import { getTopicIcon } from '@/components/molecules/TopicPillList';
import { PRODUCT_FIELD_LIMITS } from '@/lib/utils/validators';
import { slugify } from '@/lib/algorithms/slug';

export interface SubmissionFormProps {
  /** Called after a successful write, e.g. to navigate back to the feed. */
  onSubmitted?: (product: Product) => void;
  className?: string;
}

interface PreviewCardProps {
  name: string;
  tagline: string;
  logoUrl: string;
  topics: readonly TopicCategory[];
}

/**
 * Non-interactive mirror of the feed card so makers can see exactly what they
 * are about to launch. It deliberately does not reuse ProductCard, whose link
 * and upvote semantics would be misleading on a draft that has no id yet.
 */
function PreviewCard({ name, tagline, logoUrl, topics }: PreviewCardProps): React.ReactElement {
  const [logoFailed, setLogoFailed] = React.useState(false);

  return (
    <div className="pointer-events-none flex items-center gap-3 rounded-xl border border-dashed border-brand-orange/40 bg-surface-light p-3 sm:gap-4 sm:p-4 dark:bg-surface-dark">
      <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-border-light bg-gray-50 sm:h-14 sm:w-14 dark:border-border-dark dark:bg-gray-900">
        {logoUrl.length === 0 || logoFailed ? (
          <span className="flex h-full w-full items-center justify-center bg-gray-100 text-gray-400 dark:bg-gray-800">
            <ImageOff aria-hidden="true" className="h-4 w-4" />
          </span>
        ) : (
          <RemoteImage
            src={logoUrl}
            alt=""
            aria-hidden="true"
            fill
            sizes="56px"
            onError={() => setLogoFailed(true)}
            className="object-cover"
          />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="truncate text-sm font-bold text-ink-light sm:text-base dark:text-ink-dark">
            {name.trim().length > 0 ? name : 'Your product name'}
          </h3>
          {topics[0] ? (
            <Badge variant="topic" size="sm" className="hidden shrink-0 capitalize min-[430px]:inline-flex">
              {topics[0].replace(/-/g, ' ')}
            </Badge>
          ) : null}
        </div>
        <p className="mt-0.5 line-clamp-1 text-xs text-ink-muted-light sm:text-sm dark:text-ink-muted-dark">
          {tagline.trim().length > 0
            ? tagline
            : 'A one-line pitch that explains what you built.'}
        </p>
      </div>

      <UpvoteButton
        count={1}
        hasUpvoted
        onUpvote={() => undefined}
        orientation="vertical"
        size="md"
        disabled
      />
    </div>
  );
}

export function SubmissionForm({
  onSubmitted,
  className = '',
}: SubmissionFormProps): React.ReactElement {
  const submission = useProductSubmission({ onSuccess: onSubmitted });
  const [users, setUsers] = React.useState<User[]>([]);
  const [created, setCreated] = React.useState<Product | null>(null);

  React.useEffect(() => {
    let isActive = true;

    void (async () => {
      try {
        const nextUsers = await getUsers();
        if (isActive) setUsers(nextUsers);
      } catch (error) {
        console.warn('[submit] Maker list could not be loaded.', error);
      }
    })();

    return () => {
      isActive = false;
    };
  }, []);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (submission.isSubmitting) return;
    const product = await submission.submit();
    if (product) setCreated(product);
  };

  const fieldError = (field: ProductSubmissionField): string | null =>
    submission.getFieldError(field);

  const logoPreview = submission.draft.logoUrl.trim();

  if (created) {
    return (
      <div className={['flex flex-col items-center gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-6 py-10 text-center dark:border-emerald-500/30 dark:bg-emerald-500/10', className].filter(Boolean).join(' ')}>
        <CheckCircle2 aria-hidden="true" className="h-9 w-9 text-emerald-600 dark:text-emerald-400" />
        <div>
          <h2 className="text-lg font-extrabold text-ink-light dark:text-ink-dark">
            {created.name} is live
          </h2>
          <p className="mt-1 text-sm text-ink-muted-light dark:text-ink-muted-dark">
            Your launch was saved to this device and now sits at the top of today&apos;s
            leaderboard.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <Link
            href={`/posts/${created.slug}`}
            className="inline-flex h-11 items-center rounded-lg bg-brand-orange px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-brand-hover"
          >
            View {created.name}
          </Link>
          <Button
            variant="secondary"
            size="md"
            onClick={() => {
              setCreated(null);
              submission.reset();
            }}
          >
            Launch another product
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className={['flex flex-col gap-6', className].filter(Boolean).join(' ')} noValidate>
      {submission.submitError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300"
        >
          <Info aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>{submission.submitError}</p>
        </div>
      ) : null}

      <section className="flex flex-col gap-4 rounded-xl border border-border-light bg-surface-light p-4 dark:border-border-dark dark:bg-surface-dark">
        <h2 className="text-sm font-bold text-ink-light dark:text-ink-dark">The basics</h2>

        <Input
          label="Product name"
          required
          value={submission.draft.name}
          onChange={(event) => submission.setField('name', event.target.value)}
          onBlur={() => submission.markTouched('name')}
          placeholder="NeuralForge"
          maxLength={PRODUCT_FIELD_LIMITS.nameMax}
          error={fieldError('name')}
          hint={
            submission.slugPreview.length > 0
              ? `Your launch URL: /posts/${submission.slugPreview}`
              : 'We generate the launch URL from the name.'
          }
        />

        <Input
          label="Tagline"
          required
          value={submission.draft.tagline}
          onChange={(event) => submission.setField('tagline', event.target.value)}
          onBlur={() => submission.markTouched('tagline')}
          placeholder="Ship production AI agents without the orchestration plumbing"
          maxLength={PRODUCT_FIELD_LIMITS.taglineMax}
          error={fieldError('tagline')}
          hint="One sentence. This is what people read in the feed."
        />

        <Textarea
          label="Description"
          required
          value={submission.draft.description}
          onChange={(event) => submission.setField('description', event.target.value)}
          onBlur={() => submission.markTouched('description')}
          placeholder="What does it do, who is it for, and what makes it different?"
          maxLength={PRODUCT_FIELD_LIMITS.descriptionMax}
          showCounter
          error={fieldError('description')}
        />

        <Input
          label="Website URL"
          required
          type="url"
          inputMode="url"
          value={submission.draft.websiteUrl}
          onChange={(event) => submission.setField('websiteUrl', event.target.value)}
          onBlur={() => submission.markTouched('websiteUrl')}
          placeholder="yourproduct.com"
          error={fieldError('websiteUrl')}
          hint="A bare domain is upgraded to https:// automatically."
        />
      </section>

      <section className="flex flex-col gap-4 rounded-xl border border-border-light bg-surface-light p-4 dark:border-border-dark dark:bg-surface-dark">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-ink-light dark:text-ink-dark">Artwork</h2>
          <Button
            variant="ghost"
            size="sm"
            iconLeft={<Sparkles aria-hidden="true" className="h-4 w-4" />}
            onClick={submission.useSuggestedLogo}
          >
            Use a generated mark
          </Button>
        </div>

        <div className="flex items-start gap-3">
          <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-border-light bg-gray-50 dark:border-border-dark dark:bg-gray-900">
            {logoPreview.length === 0 ? (
              <span className="flex h-full w-full items-center justify-center text-gray-400">
                <ImageOff aria-hidden="true" className="h-4 w-4" />
              </span>
            ) : (
              <RemoteImage
                src={logoPreview}
                alt="Logo preview"
                fill
                sizes="56px"
                className="object-cover"
              />
            )}
          </span>

          <Input
            label="Logo URL"
            required
            containerClassName="flex-1"
            value={submission.draft.logoUrl}
            onChange={(event) => submission.setField('logoUrl', event.target.value)}
            onBlur={() => submission.markTouched('logoUrl')}
            placeholder="https://…/logo.png"
            error={fieldError('logoUrl')}
            hint="Square images look best. Unknown hosts are loaded directly instead of being optimized."
          />
        </div>

        <Textarea
          label="Gallery image URLs"
          value={submission.draft.mediaUrlsText}
          onChange={(event) => submission.setField('mediaUrlsText', event.target.value)}
          onBlur={() => submission.markTouched('mediaUrls')}
          placeholder={'https://…/screenshot-1.png\nhttps://…/screenshot-2.png'}
          rows={3}
          error={fieldError('mediaUrls')}
          hint={`One URL per line. ${submission.mediaUrls.length} of ${PRODUCT_FIELD_LIMITS.maxMedia} used.`}
        />
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-border-light bg-surface-light p-4 dark:border-border-dark dark:bg-surface-dark">
        <h2 className="text-sm font-bold text-ink-light dark:text-ink-dark">Topics</h2>
        <p className="text-xs text-ink-muted-light dark:text-ink-muted-dark">
          Pick up to {PRODUCT_FIELD_LIMITS.maxTopics} so people can find your launch.
        </p>

        <div role="group" aria-label="Product topics" className="flex flex-wrap gap-2">
          {initialTopics.map((topic) => {
            const Icon = getTopicIcon(topic.iconName);
            const isSelected = submission.draft.topics.includes(topic.slug as TopicCategory);

            return (
              <button
                key={topic.id}
                type="button"
                onClick={() => submission.toggleTopic(topic.slug as TopicCategory)}
                aria-pressed={isSelected}
                title={topic.description}
                className={[
                  'inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/40 sm:min-h-[36px] sm:px-3',
                  isSelected
                    ? 'border-brand-orange bg-brand-orange text-white'
                    : 'border-border-light bg-surface-light text-ink-muted-light hover:border-gray-300 hover:text-ink-light dark:border-border-dark dark:text-ink-muted-dark dark:hover:text-ink-dark',
                ].join(' ')}
              >
                <Icon aria-hidden="true" className="h-3.5 w-3.5" />
                {topic.name}
              </button>
            );
          })}
        </div>

        {fieldError('topics') ? (
          <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
            {fieldError('topics')}
          </p>
        ) : null}
      </section>

      {users.length > 0 ? (
        <section className="flex flex-col gap-3 rounded-xl border border-border-light bg-surface-light p-4 dark:border-border-dark dark:bg-surface-dark">
          <h2 className="text-sm font-bold text-ink-light dark:text-ink-dark">Makers</h2>
          <p className="text-xs text-ink-muted-light dark:text-ink-muted-dark">
            Credit everyone who shipped this. You are credited automatically.
          </p>

          <ul className="flex flex-col gap-1.5">
            {users.map((user) => {
              const isSelected = submission.draft.makerIds.includes(user.id);
              const isCurrentUser = user.id === CURRENT_USER_ID;

              return (
                <li key={user.id}>
                  <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 transition-colors duration-150 hover:bg-gray-50 dark:hover:bg-gray-800/60">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      disabled={isCurrentUser}
                      onChange={() => submission.toggleMaker(user.id)}
                      className="h-4 w-4 shrink-0 accent-[#FF6154]"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold text-ink-light dark:text-ink-dark">
                        {user.name}
                        {isCurrentUser ? ' (you)' : ''}
                      </span>
                      <span className="block truncate text-[11px] text-ink-muted-light dark:text-ink-muted-dark">
                        {user.headline}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>

          {fieldError('makerIds') ? (
            <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
              {fieldError('makerIds')}
            </p>
          ) : null}
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-bold text-ink-light dark:text-ink-dark">Live preview</h2>
        <PreviewCard
          name={submission.draft.name}
          tagline={submission.draft.tagline}
          logoUrl={submission.draft.logoUrl}
          topics={submission.draft.topics}
        />
        <p className="flex items-center gap-1.5 text-[11px] text-ink-muted-light dark:text-ink-muted-dark">
          <Info aria-hidden="true" className="h-3 w-3" />
          Launches are stored on this device and appear instantly in the feed.
        </p>
      </section>

      {/* Mobile sticky action bar; the bottom nav hides on this route. */}
      <div className="sticky bottom-0 -mx-4 flex items-center gap-2 border-t border-border-light bg-surface-light/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:backdrop-blur-none dark:border-border-dark dark:bg-surface-dark/95 sm:dark:bg-transparent">
        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          isLoading={submission.isSubmitting}
          loadingLabel="Publishing…"
        >
          Launch product
        </Button>
      </div>

      {slugify(submission.draft.name).length === 0 ? (
        <p className="text-[11px] text-ink-muted-light dark:text-ink-muted-dark">
          Tip: pick a name that is easy to say out loud — it becomes your public URL.
        </p>
      ) : null}
    </form>
  );
}
