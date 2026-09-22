/**
 * Remote image policy.
 *
 * `next/image` refuses to render a source whose hostname is missing from
 * `images.remotePatterns` and throws during render — which would take down the
 * whole feed as soon as someone submits a product with a logo on an unknown
 * domain. Every image in the app therefore goes through `RemoteImage`, which
 * only hands allow-listed hosts to the optimizer and renders anything else as a
 * plain `<img>`.
 *
 * This list is the single source of truth: `next.config.ts` imports it to build
 * `images.remotePatterns`.
 */

export const ALLOWED_REMOTE_IMAGE_HOSTS: readonly string[] = [
  'images.unsplash.com',
  'avatars.githubusercontent.com',
  'api.dicebear.com',
  'ph-static.imgix.net',
];

/**
 * True when the source may be handed to the Next.js image optimizer:
 * local public assets and https URLs on an allow-listed host.
 */
export function isOptimizableImageSrc(src: string): boolean {
  if (src.startsWith('/')) return true;

  try {
    const url = new URL(src);
    if (url.protocol !== 'https:') return false;
    return ALLOWED_REMOTE_IMAGE_HOSTS.includes(url.hostname);
  } catch {
    return false;
  }
}
