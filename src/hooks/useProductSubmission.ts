'use client';

import * as React from 'react';
import type {
  ID,
  Product,
  ProductSubmissionField,
  ProductSubmissionPayload,
  TopicCategory,
} from '@/types';
import { createProductFromPayload } from '@/lib/db/repository';
import { CURRENT_USER_ID } from '@/lib/db/seed-data';
import { slugify } from '@/lib/algorithms/slug';
import {
  PRODUCT_FIELD_LIMITS,
  normalizeTopicSelection,
  normalizeUrlInput,
  validateProductSubmission,
} from '@/lib/utils/validators';

/** Raw form state. Every field is a string so inputs stay fully controlled. */
export interface ProductSubmissionDraft {
  name: string;
  tagline: string;
  description: string;
  websiteUrl: string;
  logoUrl: string;
  /** One URL per line, as typed into the gallery textarea. */
  mediaUrlsText: string;
  topics: TopicCategory[];
  makerIds: ID[];
}

export interface UseProductSubmissionOptions {
  currentUserId?: ID;
  onSuccess?: (product: Product) => void;
  initialDraft?: Partial<ProductSubmissionDraft>;
}

export interface UseProductSubmissionResult {
  draft: ProductSubmissionDraft;
  /** All validation messages, keyed by field. */
  errors: Partial<Record<ProductSubmissionField, string>>;
  /** Message for the field, or null when untouched and not yet submitted. */
  getFieldError: (field: ProductSubmissionField) => string | null;
  markTouched: (field: ProductSubmissionField) => void;
  setField: (field: keyof ProductSubmissionDraft, value: string) => void;
  toggleTopic: (topic: TopicCategory) => void;
  toggleMaker: (makerId: ID) => void;
  /** Fills the logo field with a generated mark derived from the product name. */
  useSuggestedLogo: () => void;
  suggestedLogoUrl: string;
  /** URL-safe slug preview derived from the current name. */
  slugPreview: string;
  mediaUrls: string[];
  isSubmitting: boolean;
  submitAttempted: boolean;
  submitError: string | null;
  clearSubmitError: () => void;
  /** Validates and persists; resolves with the created product, or null when invalid. */
  submit: () => Promise<Product | null>;
  reset: () => void;
  isValid: boolean;
}

const EMPTY_DRAFT: ProductSubmissionDraft = {
  name: '',
  tagline: '',
  description: '',
  websiteUrl: '',
  logoUrl: '',
  mediaUrlsText: '',
  topics: [],
  makerIds: [],
};

export function parseMediaUrls(mediaUrlsText: string): string[] {
  return mediaUrlsText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function buildSuggestedLogoUrl(name: string): string {
  const seed = slugify(name) || 'launch';
  return `https://api.dicebear.com/9.x/shapes/png?seed=${encodeURIComponent(seed)}&size=160`;
}

/**
 * Submission controller: owns the draft, validates it, keeps a live slug
 * preview, and persists the launch with normalized URLs.
 */
export function useProductSubmission(
  options: UseProductSubmissionOptions = {},
): UseProductSubmissionResult {
  const { currentUserId = CURRENT_USER_ID, onSuccess, initialDraft } = options;

  const [draft, setDraft] = React.useState<ProductSubmissionDraft>(() => ({
    ...EMPTY_DRAFT,
    makerIds: [currentUserId],
    ...initialDraft,
  }));
  const [touched, setTouched] = React.useState<ReadonlySet<ProductSubmissionField>>(
    () => new Set(),
  );
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submitAttempted, setSubmitAttempted] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  const mediaUrls = React.useMemo(
    () => parseMediaUrls(draft.mediaUrlsText).slice(0, PRODUCT_FIELD_LIMITS.maxMedia),
    [draft.mediaUrlsText],
  );

  const payload: ProductSubmissionPayload = React.useMemo(
    () => ({
      name: draft.name,
      tagline: draft.tagline,
      description: draft.description,
      websiteUrl: normalizeUrlInput(draft.websiteUrl),
      logoUrl: normalizeUrlInput(draft.logoUrl),
      mediaUrls: mediaUrls.map(normalizeUrlInput),
      topics: normalizeTopicSelection(draft.topics),
      makerIds: draft.makerIds.length > 0 ? draft.makerIds : [currentUserId],
    }),
    [currentUserId, draft, mediaUrls],
  );

  const validation = React.useMemo(() => validateProductSubmission(payload), [payload]);

  const slugPreview = React.useMemo(() => slugify(draft.name), [draft.name]);

  const suggestedLogoUrl = React.useMemo(
    () => buildSuggestedLogoUrl(draft.name),
    [draft.name],
  );

  const setField = React.useCallback(
    (field: keyof ProductSubmissionDraft, value: string): void => {
      setDraft((previous) => ({ ...previous, [field]: value }));
      if (field !== 'topics' && field !== 'makerIds') {
        setTouched((previous) => new Set(previous).add(field as ProductSubmissionField));
      }
    },
    [],
  );

  const markTouched = React.useCallback((field: ProductSubmissionField): void => {
    setTouched((previous) => new Set(previous).add(field));
  }, []);

  const toggleTopic = React.useCallback((topic: TopicCategory): void => {
    setDraft((previous) => {
      const isSelected = previous.topics.includes(topic);
      return {
        ...previous,
        topics: isSelected
          ? previous.topics.filter((candidate) => candidate !== topic)
          : [...previous.topics, topic],
      };
    });
    setTouched((previous) => new Set(previous).add('topics'));
  }, []);

  const toggleMaker = React.useCallback((makerId: ID): void => {
    setDraft((previous) => {
      const isSelected = previous.makerIds.includes(makerId);
      const nextMakerIds = isSelected
        ? previous.makerIds.filter((candidate) => candidate !== makerId)
        : [...previous.makerIds, makerId];

      return {
        ...previous,
        makerIds: nextMakerIds.length > 0 ? nextMakerIds : [currentUserId],
      };
    });
    setTouched((previous) => new Set(previous).add('makerIds'));
  }, [currentUserId]);

  const useSuggestedLogo = React.useCallback((): void => {
    setDraft((previous) => ({
      ...previous,
      logoUrl: buildSuggestedLogoUrl(previous.name),
    }));
    setTouched((previous) => new Set(previous).add('logoUrl'));
  }, []);

  const getFieldError = React.useCallback(
    (field: ProductSubmissionField): string | null => {
      if (!submitAttempted && !touched.has(field)) return null;
      return validation.errors[field] ?? null;
    },
    [submitAttempted, touched, validation.errors],
  );

  const submit = React.useCallback(async (): Promise<Product | null> => {
    if (isSubmitting) return null;

    setSubmitAttempted(true);
    setSubmitError(null);

    if (!validation.isValid) {
      setSubmitError(
        Object.values(validation.errors)[0] ?? 'Complete the required fields to launch.',
      );
      return null;
    }

    setIsSubmitting(true);

    try {
      // Slug allocation happens inside the repository: it derives the slug from
      // the name, checks it against the live slug index and retries on collision,
      // all before the product row is written.
      const product = await createProductFromPayload(
        { ...payload, status: 'live' },
        currentUserId,
      );

      onSuccess?.(product);
      setDraft({ ...EMPTY_DRAFT, makerIds: [currentUserId] });
      setTouched(new Set());
      setSubmitAttempted(false);
      return product;
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'The launch could not be saved to local storage.',
      );
      return null;
    } finally {
      setIsSubmitting(false);
    }
  }, [currentUserId, isSubmitting, onSuccess, payload, validation.errors, validation.isValid]);

  const reset = React.useCallback((): void => {
    setDraft({ ...EMPTY_DRAFT, makerIds: [currentUserId] });
    setTouched(new Set());
    setSubmitAttempted(false);
    setSubmitError(null);
  }, [currentUserId]);

  const clearSubmitError = React.useCallback((): void => setSubmitError(null), []);

  return {
    draft,
    errors: validation.errors,
    getFieldError,
    markTouched,
    setField,
    toggleTopic,
    toggleMaker,
    useSuggestedLogo,
    suggestedLogoUrl,
    slugPreview,
    mediaUrls,
    isSubmitting,
    submitAttempted,
    submitError,
    clearSubmitError,
    submit,
    reset,
    isValid: validation.isValid,
  };
}
