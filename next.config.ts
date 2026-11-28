import type { NextConfig } from 'next';
import { ALLOWED_REMOTE_IMAGE_HOSTS } from './src/lib/utils/images';

// SEC-002: defense-in-depth security headers for every route.
//
// The Content-Security-Policy itself lives in `src/proxy.ts` (BATCH-04 strict
// CSP-nonce follow-up — see the follow-up note below): it is generated per
// request so it can carry a fresh `nonce` for the THEME_BOOTSTRAP inline script
// (`src/app/layout.tsx`) and for Next.js's own per-response inline flight
// scripts. The static headers here need no per-request variation.
// Confirm HSTS at the TLS terminator.
//
// (Previous BATCH-03 note: the inline-script allowance was `'unsafe-inline'` —
// the review's sanctioned stopgap. The strict follow-up was: "generate the CSP
// from a proxy/middleware with a fresh nonce per request, force dynamic
// rendering, and thread the nonce into the bootstrap script" — now landed in
// `src/proxy.ts` + `src/app/layout.tsx`. In development React also needs
// 'unsafe-eval' for its debugging helpers (handled in proxy.ts).)

const nextConfig: NextConfig = {
  images: {
    // Single source of truth shared with the RemoteImage component: any host
    // that is not listed here bypasses the optimizer instead of throwing.
    remotePatterns: ALLOWED_REMOTE_IMAGE_HOSTS.map((hostname) => ({
      protocol: 'https' as const,
      hostname,
    })),
  },
  async headers() {
    return [
      {
        // ':path*' keeps these headers on every route and asset response.
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;
