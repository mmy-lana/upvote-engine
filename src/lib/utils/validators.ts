/**
 * Form validation contracts shared by the submission flow, the comment composer
 * and the storage repository. All validators are pure and dependency-free.
 */

import type {
  CommentValidation,
  ProductSubmissionField,
  ProductSubmissionPayload,
  ProductSubmissionValidation,
  TopicCategory,
} from '@/types';

export const PRODUCT_FIELD_LIMITS = {
  nameMin: 2,
  nameMax: 60,
  taglineMin: 8,
  taglineMax: 120,
  descriptionMin: 40,
  descriptionMax: 2_000,
  urlMax: 2_048,
  maxMedia: 6,
  minTopics: 1,
  maxTopics: 5,
} as const;

export const COMMENT_BODY_MIN_LENGTH = 2;
export const COMMENT_BODY_MAX_LENGTH = 2_000;

export const TOPIC_CATEGORY_VALUES: readonly TopicCategory[] = [
  'artificial-intelligence',
  'developer-tools',
  'productivity',
  'design-tools',
  'marketing',
  'fintech',
  'saas',
  'open-source',
];

export function isTopicCategory(value: string): value is TopicCategory {
  return (TOPIC_CATEGORY_VALUES as readonly string[]).includes(value);
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

/** Adds a scheme to bare hosts (`neuralforge.dev` → `https://neuralforge.dev`). */
export function normalizeUrlInput(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) return '';
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

/**
 * Loopback, link-local, private-range and cloud-metadata hosts. Submissions are
 * rendered as clickable links and fetched as images, so a private host would turn
 * the app into an intranet port scanner for whoever opens the feed.
 */
const PRIVATE_IP_PATTERNS = [
  /^localhost$/i,
  /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/,
  /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/,
  /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/,
  /^192\.168\.\d{1,3}\.\d{1,3}$/,
  /^169\.254\.\d{1,3}\.\d{1,3}$/,
  /^0\.0\.0\.0$/,
  /^::1$/,
  /^fc00:/i,
  /^fe80:/i,
];

export function isValidHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length === 0 || /\s/.test(trimmed)) return false;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') return false;
  if (parsed.hostname.length === 0) return false;

  let normalizedHost = parsed.hostname.toLowerCase();
  if (normalizedHost.startsWith('[') && normalizedHost.endsWith(']')) {
    normalizedHost = normalizedHost.slice(1, -1);
  }
  if (normalizedHost.startsWith('::ffff:')) {
    normalizedHost = normalizedHost.slice(7);
  }
  normalizedHost = normalizedHost.replace(/\.+$/, '');

  const isPrivate = PRIVATE_IP_PATTERNS.some((pattern) => pattern.test(normalizedHost));
  if (isPrivate) return false;

  return normalizedHost.includes('.');
}

/** Keeps only known topic categories, de-duplicated and order-preserving. */
export function normalizeTopicSelection(topics: readonly string[]): TopicCategory[] {
  const selected: TopicCategory[] = [];
  topics.forEach((topic) => {
    if (!isTopicCategory(topic)) return;
    if (selected.includes(topic)) return;
    selected.push(topic);
  });
  return selected;
}

function lengthError(
  value: string,
  label: string,
  min: number,
  max: number,
): string | null {
  const length = normalizeWhitespace(value).length;
  if (length === 0) return `${label} is required.`;
  if (length < min) return `${label} needs at least ${min} characters.`;
  if (length > max) return `${label} must be ${max} characters or fewer.`;
  return null;
}

export function validateProductSubmission(
  payload: ProductSubmissionPayload,
): ProductSubmissionValidation {
  const errors: Partial<Record<ProductSubmissionField, string>> = {};

  const nameError = lengthError(
    payload.name,
    'Product name',
    PRODUCT_FIELD_LIMITS.nameMin,
    PRODUCT_FIELD_LIMITS.nameMax,
  );
  if (nameError) errors.name = nameError;

  const taglineError = lengthError(
    payload.tagline,
    'Tagline',
    PRODUCT_FIELD_LIMITS.taglineMin,
    PRODUCT_FIELD_LIMITS.taglineMax,
  );
  if (taglineError) errors.tagline = taglineError;

  const descriptionError = lengthError(
    payload.description,
    'Description',
    PRODUCT_FIELD_LIMITS.descriptionMin,
    PRODUCT_FIELD_LIMITS.descriptionMax,
  );
  if (descriptionError) errors.description = descriptionError;

  const websiteUrl = payload.websiteUrl?.trim() ?? '';
  if (websiteUrl.length === 0) {
    errors.websiteUrl = 'Website URL is required.';
  } else if (!isValidHttpUrl(websiteUrl)) {
    errors.websiteUrl = 'Enter a valid URL, for example https://yourproduct.com.';
  } else if (websiteUrl.length > PRODUCT_FIELD_LIMITS.urlMax) {
    errors.websiteUrl = `Website URL must be ${PRODUCT_FIELD_LIMITS.urlMax} characters or fewer.`;
  }

  const logoUrl = payload.logoUrl?.trim() ?? '';
  if (logoUrl.length === 0) {
    errors.logoUrl = 'Logo URL is required.';
  } else if (!isValidHttpUrl(logoUrl)) {
    errors.logoUrl = 'Logo must be a valid image URL (https://…).';
  } else if (logoUrl.length > PRODUCT_FIELD_LIMITS.urlMax) {
    errors.logoUrl = `Logo URL must be ${PRODUCT_FIELD_LIMITS.urlMax} characters or fewer.`;
  }

  const mediaUrls = payload.mediaUrls ?? [];
  if (mediaUrls.length > PRODUCT_FIELD_LIMITS.maxMedia) {
    errors.mediaUrls = `Add up to ${PRODUCT_FIELD_LIMITS.maxMedia} gallery images.`;
  } else {
    const invalidIndex = mediaUrls.findIndex((url) => !isValidHttpUrl(url));
    if (invalidIndex !== -1) {
      errors.mediaUrls = `Gallery image ${invalidIndex + 1} is not a valid URL.`;
    } else {
      const tooLongIndex = mediaUrls.findIndex(
        (url) => url.trim().length > PRODUCT_FIELD_LIMITS.urlMax,
      );
      if (tooLongIndex !== -1) {
        errors.mediaUrls = `Gallery image ${tooLongIndex + 1} exceeds the URL length limit.`;
      }
    }
  }

  const topics = normalizeTopicSelection(payload.topics ?? []);
  if (topics.length < PRODUCT_FIELD_LIMITS.minTopics) {
    errors.topics = 'Pick at least one topic so people can discover your launch.';
  } else if (topics.length > PRODUCT_FIELD_LIMITS.maxTopics) {
    errors.topics = `Choose up to ${PRODUCT_FIELD_LIMITS.maxTopics} topics.`;
  }

  const makerIds = (payload.makerIds ?? []).filter(isNonEmptyString);
  if (makerIds.length === 0) {
    errors.makerIds = 'At least one maker must be credited.';
  }

  return { isValid: Object.keys(errors).length === 0, errors };
}

export function validateCommentBody(body: string): CommentValidation {
  const normalized = body.trim();

  if (normalized.length === 0) {
    return { isValid: false, errors: { body: 'Write something before posting.' } };
  }
  if (normalized.length < COMMENT_BODY_MIN_LENGTH) {
    return {
      isValid: false,
      errors: { body: `Comments need at least ${COMMENT_BODY_MIN_LENGTH} characters.` },
    };
  }
  if (normalized.length > COMMENT_BODY_MAX_LENGTH) {
    return {
      isValid: false,
      errors: {
        body: `Comments must be ${COMMENT_BODY_MAX_LENGTH} characters or fewer.`,
      },
    };
  }

  return { isValid: true, errors: {} };
}

export function validateCollectionName(name: string): string | null {
  const normalized = normalizeWhitespace(name);
  if (normalized.length === 0) return 'Collection name is required.';
  if (normalized.length > 60) return 'Collection name must be 60 characters or fewer.';
  return null;
}

/** First error message in field order — handy for a single inline alert. */
export function getFirstErrorMessage(
  errors: Partial<Record<string, string>>,
): string | null {
  const [first] = Object.values(errors);
  return first ?? null;
}
