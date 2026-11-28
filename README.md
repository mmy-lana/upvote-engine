# UpvoteEngine | High-Performance Upvoting & Discovery Engine

Live Application: https://upvote-engine.vercel.app

A local-first Product Hunt discovery demo built with Next.js (App Router), Tailwind CSS v4, TypeScript, and a deterministic IndexedDB persistence engine. Engineered for sub-16ms optimistic micro-interactions (lab-measured 2.4-4ms), mathematical rank-decay scheduling, and defense-in-depth security hardening. All launches, votes, and comments are fabricated demo data stored locally in the browser - see "Demo Data & Local Persistence" below.

---

## Executive Highlights

- Sub-16ms Optimistic UI Response: Optimistic upvoting measured at 2.4-4ms in lab conditions (well under the 16ms frame budget), with nested comment threading and pre-mutation snapshot rollbacks.
- Deterministic Gravity Decay Ranking: Fixed-timestamp comparator evaluation preventing V8 sort instability across daily and category feeds.
- Local-First Persistence: Normalized IndexedDB transaction layer with single-settlement guards and an isolated, quota-guarded localStorage fallback bridge (best-effort durability, not a hardened store).
- Defense-in-Depth Security: Strict IPv4-mapped IPv6 canonicalization, SSRF protection against RFC-1918/cloud metadata endpoints, and sanitized external protocol handlers (statically reviewed; not adversarially tested), plus nonce-based CSP and security headers on every route.
- Mobile-First Touch Ergonomics: 44x44px minimum touch-target hit areas on interactive controls (enlarged after an audit measured 22x22px card links), near-zero layout shift (lab-measured CLS 0.0169 at 390px, within the "good" < 0.1 threshold), and iOS Safari auto-zoom suppression.

---

## Core Engineering & Problem-Solving Matrix

| Challenge | Architectural Defect Addressed | Production Solution |
| :--- | :--- | :--- |
| Optimistic Concurrency | Relative count drift (`count - delta`) during concurrent multi-tab writes | Pre-mutation snapshot registries restoring authoritative integer state on transaction failure |
| Sort Transitivity | Changing `Date.now()` during `Array.prototype.sort()` violating weak ordering | Timestamp-frozen comparator passes guaranteeing strict mathematical transitivity |
| Category Rank Skew | Recalculating rank badges within filtered subsets, falsely awarding `#1` | Cohort-wide rank assignment executed prior to category/search query filtering |
| Client-Side SSRF | Private IP / cloud metadata access via embedded markdown or logos | Bracket-stripping IPv6 normalization blocking `::ffff:127.0.0.1` and `169.254.169.254` |
| Viewport Jitter | Disappearing desktop scrollbars causing 15px-17px grid jumps on modal open | Automated scrollbar gutter width calculation with compensatory body padding |
| Mobile Touch Delay | 300ms double-tap zoom delay and accidental parent card link clicks | Global `touch-action: manipulation` and isolated 44x44px comment hit boundaries |

---

## Technical Architecture

```
                                  Client Browser
  ┌─────────────────────────────────────────────────────────────────────────────┐
  │                           React UI Components                               │
  │    (ProductFeed, ProductCard, UpvoteButton, CommentTree, SearchInput)       │
  └──────────────────────▲───────────────────────────────┬──────────────────────┘
                         │                               │
            Optimistic UI Updates               Action Dispatch
            (<16ms Render State)                         │
                         │                               ▼
  ┌──────────────────────┴──────────────────────────────────────────────────────┐
  │                           Domain Hooks & Engine                             │
  │            - useUpvote (Snapshot registry & atomic rollbacks)               │
  │            - useProductsFeed (Timestamp-frozen gravity ranking)             │
  │            - useComments (Cycle-safe recursive thread builder)              │
  └──────────────────────▲───────────────────────────────┬──────────────────────┘
                         │                               │
             Storage Event Subscription             Transaction
                         │                               │
  ┌──────────────────────┴───────────────────────────────▼──────────────────────┐
  │                         AppDatabase Adapter                                 │
  │  Primary Engine: IndexedDB (Store: 'product_hunt_clone_db')                 │
  │  Fallback Bridge: Quota-Guarded LocalStorage Sync ('ph_state_backup')       │
  └─────────────────────────────────────────────────────────────────────────────┘
```

---

## Mathematical Ranking Formula

Product ranking inside daily aggregation buckets uses a gravity-decay model:

```
Score = (U + 0.2 * C) / (T + 2)^G
```

Where:
- U = Authoritative Upvote Count
- C = Discussion Comment Count (0.2 weighting)
- T = Elapsed time in hours since launch timestamp
- G = Gravity constant (1.6 for live feeds, 1.2 for historical daily archives)

To guarantee sort transitivity across large collections, all pairwise comparison calls freeze the calculation timestamp (`freezeTimestamp`) before executing `Array.prototype.sort()`.

---

## Tech Stack & Tooling

- Framework: Next.js (App Router, Server & Client Components)
- Styling: Tailwind CSS v4 (CSS-first `@theme` configuration, zero legacy config files)
- Language: TypeScript (Strict mode, zero `any`, zero untyped downcasts)
- Icons: Lucide React
- Storage: Native HTML5 IndexedDB API with typed ObjectStore interfaces
- Package Manager: pnpm

---

## Verification & Quality Gates

The codebase enforces strict zero-warning compilation and type boundaries. Requires Node.js >= 20.9.0 (see `engines` in `package.json`) and pnpm:

```bash
# Typecheck
pnpm typecheck

# Lint
pnpm lint

# Production Build
pnpm build

# Development Server
pnpm dev
```

### Audit Compliance Checklist

- [x] OWASP Top 10 client-side mitigations applied (SSRF, open redirect, identity spoofing).
- [x] Atomic transactions across upvote records and counter mutations.
- [x] Near-zero layout shift: lab-measured CLS 0.0169 at 390px (within the "good" < 0.1 threshold), checked at 360px, 390px, 768px, and 1280px viewports. (An earlier "CLS = 0" claim was refuted by measurement - the value is small but nonzero.)
- [x] 44x44px minimum touch-target hit areas on all interactive controls (enlarged after an audit measured 22x22px card links at every width).
- [x] Intercepting route modal (`@modal/(.)posts/[slug]`) and direct page access parity.
- [x] Zero decorative emojis in source code, comments, documentation, and commit messages.

---

## Demo Data & Local Persistence

- All products, upvotes, and comments are fabricated demo content. There is no backend: data is seeded into browser-local IndexedDB (`product_hunt_clone_db`) on first visit, with a quota-guarded localStorage bridge (`ph_state_backup`) as a best-effort fallback.
- A persistent "Demo data - sample launches & votes stored locally" notice is shown on the feed and product detail surfaces.
- Clearing site data resets the demo to its seeded state.

## Rendering, SEO & Security Notes

- All routes render dynamically with per-response CSP nonces threaded from `src/proxy.ts` into the `THEME_BOOTSTRAP` inline script; pages are not build-prerendered static HTML.
- `sitemap.xml` covers `/`, `/submit`, and the 8 topic pages only. Product detail pages hydrate their content client-side from local IndexedDB and are intentionally excluded from the sitemap.
- Every route serves a strict nonce-based CSP, `X-Content-Type-Options: nosniff`, `frame-ancestors`, and `Referrer-Policy` headers (see `next.config.ts` and `src/proxy.ts`).

---

## License

MIT License - see `LICENSE` for the full text and `THIRD-PARTY-NOTICES.md` for third-party attribution.
