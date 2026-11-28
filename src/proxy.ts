import { NextRequest, NextResponse } from 'next/server';

// BATCH-04 strict CSP-nonce follow-up (see the follow-up note in next.config.ts):
// generate the CSP here with a fresh nonce per request, force dynamic rendering
// (the root layout reads `x-nonce` via `headers()`), and thread the nonce into
// the THEME_BOOTSTRAP script in `src/app/layout.tsx`. Next.js applies the same
// nonce to its own inline scripts automatically from the CSP request header.
//
// In development React uses `eval` for debugging helpers, so `'unsafe-eval'`
// is required there; it is not needed in production.
export function proxy(request: NextRequest) {
  const nonce = crypto.randomUUID();
  const isDev = process.env.NODE_ENV === 'development';

  const cspHeader = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "media-src 'self' blob: https:",
    "connect-src 'self'",
    // No nonce here on purpose: a style nonce would suppress 'unsafe-inline'
    // and block inline style attributes used across the UI.
    "style-src 'self' 'unsafe-inline'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${
      isDev ? " 'unsafe-eval'" : ''
    }`,
  ].join('; ');

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', cspHeader);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
  response.headers.set('Content-Security-Policy', cspHeader);
  return response;
}

// Skip framework static assets; the policy is only meaningful for documents
// and the requests their markup makes.
export const config = {
  matcher: [
    {
      source: '/((?!_next/static|_next/image).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
