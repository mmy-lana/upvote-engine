/**
 * URL slug generation for products, topics and collections.
 */

export const MAX_SLUG_LENGTH = 72;

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const COMBINING_MARKS = /[\u0300-\u036f]/g;

/**
 * Normalizes arbitrary text into a URL-safe slug: diacritics are folded, case is
 * lowered, and every run of non-alphanumeric characters collapses into a dash.
 */
export function slugify(input: string): string {
  const base = input
    .normalize('NFKD')
    .replace(COMBINING_MARKS, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (base.length <= MAX_SLUG_LENGTH) return base;

  return base.slice(0, MAX_SLUG_LENGTH).replace(/-+$/g, '');
}

/**
 * Produces a slug that is guaranteed to be unique against the supplied set,
 * suffixing `-2`, `-3`, … on collision.
 */
export function generateUniqueSlug(name: string, existingSlugs: ReadonlySet<string>): string {
  const baseSlug = slugify(name) || 'product';

  let candidate = baseSlug;
  let counter = 2;

  while (existingSlugs.has(candidate)) {
    candidate = `${baseSlug}-${counter}`;
    counter += 1;
  }

  return candidate;
}

export function isValidSlug(value: string): boolean {
  return value.length > 0 && value.length <= MAX_SLUG_LENGTH && SLUG_PATTERN.test(value);
}

/**
 * Decodes a slug taken from a route parameter.
 *
 * Next.js hands route segments to `params` / `useParams` still percent-encoded
 * (`/posts/caf%C3%A9-app` arrives as `caf%C3%A9-app`), while the slug index
 * stores plain slugs, so an encoded link would otherwise miss. Both the page
 * route and the intercepting modal route resolve the same URL independently and
 * must decode identically or they would disagree about which product to show.
 * Malformed percent-encoding is left untouched rather than thrown.
 */
export function decodeRouteSlug(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
