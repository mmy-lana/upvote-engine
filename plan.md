# Product Hunt Clone (Upvoting System) — Architecture & System Plan

---

## 1. System Overview & Architectural Manifesto

### 1.1 Executive Summary
This document specifies the complete production architecture for a modern, high-performance **Product Hunt Clone** built with **Next.js (App Router)**, **Tailwind CSS**, and **TypeScript**. The application recreates the signature Product Hunt discovery experience, featuring a daily-bucketed product feed, optimistic upvote engine, nested discussion threads, client-side search/filtering, product submission workflow, and responsive details drawer/modal.

### 1.2 Design Language, Framework & Build Configuration
*   **Tailwind CSS (v4 Engine)**: Configured strictly via CSS-first `@theme` block in `src/app/globals.css` (no legacy `tailwind.config.js`). Dark mode adheres to class-based overrides via standard root selector.
    ```css
    @import "tailwindcss";

    @theme {
      --color-brand-orange: #FF6154;
      --color-brand-hover: #DE4F43;
      --color-canvas-light: #FBFBFB;
      --color-surface-light: #FFFFFF;
      --color-border-light: #E5E7EB;
      --color-canvas-dark: #0D1117;
      --color-surface-dark: #161B22;
      --color-border-dark: #30363D;
    }
    ```
*   **Next.js Image Security (`next.config.ts`)**: To prevent runtime crashes with remote avatar/logo sources, allow standard placeholder and image domains:
    ```typescript
    import type { NextConfig } from 'next';

    const nextConfig: NextConfig = {
      images: {
        remotePatterns: [
          { protocol: 'https', hostname: 'images.unsplash.com' },
          { protocol: 'https', hostname: 'avatars.githubusercontent.com' },
          { protocol: 'https', hostname: 'api.dicebear.com' },
          { protocol: 'https', hostname: 'ph-static.imgix.net' },
        ],
      },
    };

    export default nextConfig;
    ```
*   **Z-Index Layering Scale**:
    *   `z-40`: Mobile `BottomNav` (`fixed bottom-0 left-0 right-0`).
    *   `z-50`: Modal backdrop, intercepting route overlays, and mobile detail drawer.

### 1.3 Key Performance & UX Constraints
*   **Optimistic Upvotes**: Zero-latency UI response (< 16ms) with atomic rollback on failure.
*   **Mobile Touch Ergonomics**: Minimum 44x44px touch targets on mobile viewports (360px–430px); fixed bottom interaction sheets instead of awkward nested desktop modals.
*   **Deterministic Storage**: IndexedDB storage layer with unified fallback to `localStorage` when IndexedDB is restricted, paired with an initial mock hydration seed of products, makers, and topics.
*   **Zero Layout Shift**: Strict aspect-ratio containers for logos, avatars, and media previews.

---

## 2. Data Schema & Pure TypeScript Interfaces

```typescript
// ==========================================
// 1. DOMAIN IDENTIFIERS & BASE PRIMITIVES
// ==========================================

export type ID = string;
export type Timestamp = string; // ISO-8601 string
export type Slug = string;

export type TopicCategory = 
  | 'artificial-intelligence'
  | 'developer-tools'
  | 'productivity'
  | 'design-tools'
  | 'marketing'
  | 'fintech'
  | 'saas'
  | 'open-source';

export interface User {
  id: ID;
  username: string;
  name: string;
  avatarUrl: string;
  headline: string;
  websiteUrl?: string;
  twitterHandle?: string;
  isMaker: boolean;
  createdAt: Timestamp;
}

export interface Topic {
  id: ID;
  slug: TopicCategory | string;
  name: string;
  description: string;
  iconName: string; // Lucide icon identifier
}

export interface ProductMedia {
  id: ID;
  type: 'image' | 'video';
  url: string;
  thumbnailUrl: string;
  altText: string;
  order: number;
}

export interface Product {
  id: ID;
  slug: Slug;
  name: string;
  tagline: string;
  description: string;
  logoUrl: string;
  websiteUrl: string;
  topics: TopicCategory[];
  makerIds: ID[];
  media: ProductMedia[];
  upvoteCount: number;
  commentCount: number;
  status: 'pending' | 'live';
  dailyRank?: number;
  featuredAt: Timestamp; // Product Hunt "Day" bucket
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface UpvoteRecord {
  id: ID;
  userId: ID;
  productId: ID;
  createdAt: Timestamp;
}

export interface CommentUpvoteRecord {
  id: ID;
  userId: ID;
  commentId: ID;
  createdAt: Timestamp;
}

export interface Comment {
  id: ID;
  productId: ID;
  userId: ID;
  parentId: ID | null; // Null indicates root-level comment
  body: string;
  upvoteCount: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ThreadedComment extends Comment {
  author: User;
  replies: ThreadedComment[];
  userHasUpvoted: boolean;
}

export interface Collection {
  id: ID;
  userId: ID;
  name: string;
  description: string;
  isPrivate: boolean;
  productIds: ID[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// ==========================================
// 2. STATE & QUERY ENGINE CONTRACTS
// ==========================================

export type TimeWindow = 'today' | 'yesterday' | 'week' | 'month' | 'all';
export type SortOption = 'ranking' | 'upvotes' | 'newest' | 'comments';

export interface FeedFilterState {
  timeWindow: TimeWindow;
  selectedTopic: TopicCategory | 'all';
  sortBy: SortOption;
  searchQuery: string;
}

export interface ProductSubmissionPayload {
  name: string;
  tagline: string;
  description: string;
  websiteUrl: string;
  logoUrl: string;
  mediaUrls: string[];
  topics: TopicCategory[];
  makerIds: ID[];
}

export interface UpvoteMutationResult {
  productId: ID;
  hasUpvoted: boolean;
  newUpvoteCount: number;
}

export interface StorageSchema {
  products: Product[];
  users: User[];
  topics: Topic[];
  upvotes: UpvoteRecord[];
  commentUpvotes: CommentUpvoteRecord[];
  comments: Comment[];
  collections: Collection[];
  currentUser: User;
}
```

---

## 3. Storage Architecture & Persistence Layer

The system runs on a Client-First Reactive Storage Engine. It leverages IndexedDB via a normalized, typed wrapper with an automatic `localStorage` synchronization bridge for user sessions and vote registries.

```
┌─────────────────────────────────────────────────────────────┐
│                       React UI Layer                        │
│   (useProducts, useUpvoteEngine, useDiscussionThread)      │
└───────────────▲─────────────────────────────┬───────────────┘
                │ Reactive Subscription       │ Dispatch Action
                │                             ▼
┌───────────────┴─────────────────────────────────────────────┐
│                 Optimistic State Manager                    │
│      - Instant State Mutation                              │
│      - Rollback Registry                                    │
│      - Conflict Resolution (Local Time vs Server Rank)      │
└───────────────▲─────────────────────────────┬───────────────┘
                │ Read                        │ Write
                ▼                             ▼
┌─────────────────────────────────────────────────────────────┐
│               Storage Bridge & Persistence                  │
│   Primary Engine: IndexedDB (Store: 'ph_clone_v1')          │
│   Fallback Sync: LocalStorage Registry ('ph_state_backup')  │
└─────────────────────────────────────────────────────────────┘
```

### 3.1 Database Adapter Implementation Specification
*   **Database Name**: `product_hunt_clone_db`
*   **Object Stores**:
    *   `products` (Key: `id`, Indexes: `slug`, `featuredAt`, `upvoteCount`)
    *   `users` (Key: `id`, Indexes: `username`)
    *   `upvotes` (Key: `id`, Indexes: `[userId+productId]`, `productId`, `userId`)
    *   `comments` (Key: `id`, Indexes: `productId`, `parentId`, `createdAt`)
    *   `collections` (Key: `id`, Indexes: `userId`)

### 3.2 Seeding & Fallback Strategy
*   On first load, if the `products` store is empty, initialize the database with standard curated seed records (representing "Today", "Yesterday", and "Past 7 Days" launches).
*   Active Current User is pinned to a mock "Maker" profile to allow zero-auth local submissions, comments, and upvotes immediately out of the box.

---

## 4. Component Architecture & Structural Breakdown

```
src/
├── app/
│   ├── layout.tsx                     # Root HTML shell; renders { children, modal } parallel slots
│   ├── page.tsx                       # Master Feed View (Today, Yesterday, Filters)
│   ├── posts/
│   │   └── [slug]/
│   │       └── page.tsx               # Dedicated Standalone Product Detail Page
│   ├── submit/
│   │   └── page.tsx                   # Product Submission Flow
│   ├── topics/
│   │   └── [slug]/
│   │       └── page.tsx               # Topic-specific Leaderboard
│   ├── @modal/
│   │   ├── default.tsx                # Returns null; satisfies Next.js parallel route fallback
│   │   └── (.)posts/[slug]/
│   │       └── page.tsx               # Intercepting Route Modal for Desktop / Drawer for Mobile
├── components/
│   ├── atoms/
│   │   ├── Button.tsx                 # Base Button with primary orange, secondary, ghost variants
│   │   ├── UpvoteButton.tsx           # Vertical/Horizontal upvote button with active state & count
│   │   ├── Badge.tsx                  # Topic and Rank pill badges
│   │   ├── Avatar.tsx                 # User and Maker avatars with fallback initials
│   │   ├── Input.tsx                  # Standard form input with focus ring & error state
│   │   ├── Textarea.tsx               # Auto-expanding or formatted textarea
│   │   ├── Tooltip.tsx                # Contextual tooltip for keyboard shortcuts and labels
│   │   └── Skeleton.tsx               # Content placeholder loaders
│   ├── molecules/
│   │   ├── ProductCard.tsx            # Main list item card with responsive layout
│   │   ├── MakerBadge.tsx             # Maker indicator with avatar + hover popover
│   │   ├── SearchInput.tsx            # Debounced search bar with Cmd+K badge
│   │   ├── TopicPillList.tsx          # Horizontally scrollable topic list
│   │   ├── MediaGallery.tsx           # Product screenshot carousel / lightbox preview
│   │   ├── ShareButton.tsx            # Web Share API + copy link fallback
│   │   └── DateDivider.tsx            # "Today", "Yesterday", "MMMM DD" separator
│   ├── organisms/
│   │   ├── AppHeader.tsx              # Brand logo, global search, topic navigation, submit button
│   │   ├── BottomNav.tsx              # Mobile-only fixed navigation bar (360px - 768px)
│   │   ├── ProductFeed.tsx            # Feed orchestrator with bucketing and virtualized layout
│   │   ├── ProductDetailView.tsx      # Comprehensive product overview, gallery, makers, description
│   │   ├── CommentTree.tsx            # Nested comment list with reply forms and maker highlight
│   │   ├── SubmissionForm.tsx         # Multi-field product launch creator
│   │   └── TrendingSidebar.tsx        # Trending topics, upcoming launches, newsletter signup
│   └── templates/
│       ├── MainFeedLayout.tsx         # Two-column layout (Feed: 70%, Sidebar: 30%)
│       └── DetailModalSheet.tsx       # Hybrid modal (Desktop) and Slide-over Bottom Sheet (Mobile)
├── hooks/
│   ├── useUpvote.ts                   # Optimistic upvote logic & sync
│   ├── useProductsFeed.ts             # Filtering, bucketing, sorting, and pagination
│   ├── useComments.ts                 # Recursive comment threading & author binding
│   ├── useProductSubmission.ts        # Validation, slugify, and persistence logic
│   └── useMediaQuery.ts               # Viewport detection (360px, 768px, 1024px)
├── lib/
│   ├── db/
│   │   ├── idb-client.ts              # IndexedDB typed connector
│   │   ├── seed-data.ts               # Default rich mock products & users
│   │   └── repository.ts              # Data Access Object for state queries
│   ├── algorithms/
│   │   ├── ranking.ts                 # Time-decay score calculation
│   │   └── threading.ts               # Flat list to nested comment tree transformation
│   ├── utils/
│   │   ├── formatting.ts              # Relative dates, number abbreviation (1.2k)
│   │   └── validators.ts              # Form validation schemas
│   └── constants/
│       └── theme.ts                   # Color constants, breakpoints, defaults
```

---

## 5. Core Feature Logic & Algorithmic Specifications

### 5.1 The Product Ranking & Decay Engine
To emulate Product Hunt's organic feed hierarchy while maintaining fairness across launch days, items are sorted within their target date bucket using a modified **Gravity Decay Formula**:

$$\text{Score} = \frac{(U - 1)}{(T + 2)^{G}} + B$$

Where:
*   $U$ = Total Upvotes
*   $T$ = Time elapsed in hours since launch (`featuredAt`)
*   $G$ = Gravity constant ($1.6$ for standard feeds, $1.2$ for daily aggregates)
*   $B$ = Engagement boost factor: $(\text{CommentCount} \times 0.2)$

```typescript
// src/lib/algorithms/ranking.ts

export function calculateProductRankScore(
  upvotes: number,
  featuredAt: string,
  commentCount: number = 0,
  gravity: number = 1.6
): number {
  const launchTime = new Date(featuredAt).getTime();
  const currentTime = Date.now();
  
  // Calculate elapsed time in hours (minimum 0 to prevent negative or zero division)
  const elapsedHours = Math.max(0, (currentTime - launchTime) / (1000 * 60 * 60));
  
  // Prevent negative scoring from upvote counts <= 0
  const normalizedVotes = Math.max(0, upvotes);
  
  const engagementBonus = commentCount * 0.2;
  const denominator = Math.pow(elapsedHours + 2, gravity);
  
  return (normalizedVotes + engagementBonus) / denominator;
}

export function sortProductsByRank(products: Product[]): Product[] {
  return [...products].sort((a, b) => {
    const scoreA = calculateProductRankScore(a.upvoteCount, a.featuredAt, a.commentCount);
    const scoreB = calculateProductRankScore(b.upvoteCount, b.featuredAt, b.commentCount);
    return scoreB - scoreA;
  });
}
```

### 5.2 Date Bucketing Strategy
Products are grouped into time buckets to preserve the classic Product Hunt "Today", "Yesterday", and historic timeline flow:

```typescript
// src/lib/algorithms/bucketing.ts

export interface ProductDateGroup {
  label: string;
  dateKey: string; // YYYY-MM-DD
  products: Product[];
}

export function bucketProductsByDate(products: Product[]): ProductDateGroup[] {
  const groups: Map<string, Product[]> = new Map();
  const now = new Date();
  
  const todayKey = now.toISOString().split('T')[0];
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = yesterday.toISOString().split('T')[0];

  products.forEach((product) => {
    const productDateKey = new Date(product.featuredAt).toISOString().split('T')[0];
    if (!groups.has(productDateKey)) {
      groups.set(productDateKey, []);
    }
    groups.get(productDateKey)!.push(product);
  });

  const sortedKeys = Array.from(groups.keys()).sort((a, b) => b.localeCompare(a));

  return sortedKeys.map((dateKey) => {
    let label = '';
    if (dateKey === todayKey) {
      label = 'Today';
    } else if (dateKey === yesterdayKey) {
      label = 'Yesterday';
    } else {
      const date = new Date(dateKey + 'T00:00:00');
      label = new Intl.DateTimeFormat('en-US', {
        month: 'long',
        day: 'numeric',
        weekday: 'long',
      }).format(date);
    }

    // Sort products inside bucket by total upvotes or rank score
    const sortedBucketProducts = groups.get(dateKey)!.sort((a, b) => b.upvoteCount - a.upvoteCount);

    return {
      label,
      dateKey,
      products: sortedBucketProducts,
    };
  });
}
```

### 5.3 Optimistic Upvote Algorithm with Atomic Rollback
The upvote system must execute in under 16ms on the screen without waiting for database operations to finish. If an indexedDB write fails, the UI rolls back cleanly and issues a toast warning.

```typescript
// src/hooks/useUpvoteEngine.ts
'use client';

import { useState, useCallback } from 'react';
import { Product, ID } from '@/types';
import { toggleUpvoteInStorage } from '@/lib/db/repository';

export function useUpvoteEngine(
  initialProducts: Product[],
  initialUserUpvotes: Set<ID>,
  currentUserId: ID
) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [upvotedIds, setUpvotedIds] = useState<Set<ID>>(initialUserUpvotes);
  const [inFlightIds, setInFlightIds] = useState<Set<ID>>(new Set());

  const handleToggleUpvote = useCallback(async (productId: ID) => {
    // Avoid double clicks while processing
    if (inFlightIds.has(productId)) return;

    const hasVoted = upvotedIds.has(productId);
    const delta = hasVoted ? -1 : 1;

    // 1. Optimistic Updates
    setUpvotedIds((prev) => {
      const next = new Set(prev);
      if (hasVoted) next.delete(productId);
      else next.add(productId);
      return next;
    });

    setProducts((prev) =>
      prev.map((item) =>
        item.id === productId
          ? { ...item, upvoteCount: Math.max(0, item.upvoteCount + delta) }
          : item
      )
    );

    setInFlightIds((prev) => new Set(prev).add(productId));

    try {
      // 2. Persist to IndexedDB / Backend
      await toggleUpvoteInStorage(currentUserId, productId);
    } catch (error) {
      // 3. Rollback on Failure
      setUpvotedIds((prev) => {
        const next = new Set(prev);
        if (hasVoted) next.add(productId);
        else next.delete(productId);
        return next;
      });

      setProducts((prev) =>
        prev.map((item) =>
          item.id === productId
            ? { ...item, upvoteCount: Math.max(0, item.upvoteCount - delta) }
            : item
        )
      );

      console.error('Failed to commit upvote to persistent store:', error);
    } finally {
      setInFlightIds((prev) => {
        const next = new Set(prev);
        next.delete(productId);
        return next;
      });
    }
  }, [upvotedIds, inFlightIds, currentUserId]);

  return {
    products,
    upvotedIds,
    handleToggleUpvote,
    isProcessing: (id: ID) => inFlightIds.has(id),
  };
}
```

### 5.4 Recursive Discussion Threading Algorithm
Comments are stored in a flat array in IndexedDB with a `parentId` pointer. They are transformed in $O(N)$ time into a recursive tree structure with author profiles linked:

```typescript
// src/lib/algorithms/slug.ts
export function generateUniqueSlug(name: string, existingSlugs: Set<string>): string {
  const baseSlug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  let candidate = baseSlug || 'product';
  let counter = 2;

  while (existingSlugs.has(candidate)) {
    candidate = `${baseSlug}-${counter}`;
    counter++;
  }

  return candidate;
}

// src/lib/algorithms/threading.ts
import { Comment, ThreadedComment, User, ID } from '@/types';

export function buildCommentTree(
  rawComments: Comment[],
  users: Map<ID, User>,
  userUpvotedCommentIds: Set<ID>
): ThreadedComment[] {
  const commentMap = new Map<ID, ThreadedComment>();
  const rootComments: ThreadedComment[] = [];

  // Pass 1: Initialize threaded node objects
  rawComments.forEach((comment) => {
    const author: User = users.get(comment.userId) || {
      id: comment.userId,
      username: 'anonymous',
      name: 'Anonymous User',
      avatarUrl: '/avatars/default.png',
      headline: 'Community Member',
      isMaker: false,
      createdAt: new Date().toISOString(),
    };

    commentMap.set(comment.id, {
      ...comment,
      author,
      replies: [],
      userHasUpvoted: userUpvotedCommentIds.has(comment.id),
    });
  });

  // Pass 2: Connect parents and children
  rawComments.forEach((comment) => {
    const current = commentMap.get(comment.id)!;
    if (comment.parentId && commentMap.has(comment.parentId)) {
      const parent = commentMap.get(comment.parentId)!;
      parent.replies.push(current);
    } else {
      rootComments.push(current);
    }
  });

  // Sort root and replies chronologically (earliest first for discussion flow)
  const sortRecursive = (nodes: ThreadedComment[]) => {
    nodes.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    nodes.forEach((node) => {
      if (node.replies.length > 0) {
        sortRecursive(node.replies);
      }
    });
  };

  sortRecursive(rootComments);
  return rootComments;
}
```

---

## 6. Mobile-First Responsive Layout Specifications

| Viewport Width | Device Target | Feed Layout | Upvote Target Position | Detail Experience | Bottom Navigation |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **360px – 429px** | Small phones (iPhone SE, Galaxy A) | 1 Column, compact 56px row height, tags hidden | Right-side pinned (min 44x44px touch box) | Bottom sheet slide-up (`z-50`, 95% viewport height) | Active (`z-40`, hides when modal/sheet is open) |
| **430px – 767px** | Large phones (Pro Max, Pixel XL) | 1 Column, full tagline, 1 topic badge | Right-side vertical pill (min 44x44px touch box) | Full-width slide-over drawer (`z-50`) | Active (`z-40`, hides when modal/sheet is open) |
| **768px – 1023px** | Tablets (iPad Mini, Air, Surface) | 1 Column + compact sidebar bottom | Left-side classic chevron upvote | Center modal dialog (`z-50`, 640px max-width) | Hidden (Top navigation bar takes over) |
| **1024px – 1439px**| Laptops & Desktop Displays | 2 Column (Feed: 68%, Sidebar: 32%) | Left-side classic chevron upvote | Intercepting route modal (`z-50`, 840px max-width) | Hidden |
| **1440px+** | Ultra-wide & Large Screens | 2 Column, centered container (1200px max) | Left-side with hover orange accent | Intercepting route modal (`z-50`, 960px max-width) | Hidden |

### Touch Target Guarantees:
*   The Upvote button on viewports $< 768\text{px}$ is explicitly rendered with `min-h-[48px] min-w-[48px]` with click protection that does not trigger the parent product modal link.
*   The submission CTA on mobile is anchored inside the bottom sticky bar with an unmistakable orange highlight (`#FF6154`).

---

## 7. 5-Phase Implementation Plan

### Phase 1: Types, Storage/API Client Config, and Base Utilities
**Goal**: Build the zero-dependency contract, schemas, mock seed data, and deterministic IndexedDB repository.

*   **Task 1.1: Core Types & Interfaces**
    *   Create `src/types/index.ts` declaring all interfaces (`Product`, `User`, `Topic`, `Comment`, `UpvoteRecord`, `StorageSchema`).
*   **Task 1.2: Seed Data Generator**
    *   Create `src/lib/db/seed-data.ts`.
    *   Provide 12 realistic products across 4 topics (AI, DevTools, Productivity, Design) distributed across Today, Yesterday, and 3 days ago.
    *   Provide 5 realistic maker user profiles with mock avatar URLs and headlines.
*   **Task 1.3: IndexedDB Database Adapter & Atomic Operations**
    *   Create `src/lib/db/idb-client.ts` annotated with `'use client'`. Implement a lazy initialization accessor (`getDbClient()`) to ensure no IndexedDB browser code executes in SSR context.
    *   Define object stores: `products`, `users`, `topics`, `upvotes`, `commentUpvotes`, `comments`, `collections`.
    *   Implement compound transactional method `toggleUpvoteInStorage(userId, productId)` opening `db.transaction(['upvotes', 'products'], 'readwrite')` ensuring both the vote record mutation and the counter increment/decrement commit atomically.
*   **Task 1.4: Pure Algorithms & Formatting Utilities**
    *   Create `src/lib/algorithms/ranking.ts` (Gravity decay function).
    *   Create `src/lib/algorithms/bucketing.ts` (Daily grouping logic).
    *   Create `src/lib/algorithms/threading.ts` (Comment tree resolver).
    *   Create `src/lib/utils/formatting.ts` (Relative timestamps like "3h ago", number formatter like `1.4k`).

### Phase 2: Design Foundation & Atomic UI Primitives
**Goal**: Implement the brand typography, Tailwind palette, and pure uncoupled visual primitives with zero external UI library locks.

*   **Task 2.1: Tailwind Theme Tokens & System CSS**
    *   Configure Tailwind colors for Product Hunt Orange (`#FF6154`), hover state (`#DE4F43`), background neutrals, and dark mode tokens.
*   **Task 2.2: Atom - UpvoteButton (`src/components/atoms/UpvoteButton.tsx`)**
    *   Implement vertical mode (Desktop: Chevron on top, count on bottom) and horizontal mode (Mobile: Chevron on left, count on right).
    *   Styling: Inactive state (`bg-white border-gray-200 text-gray-700 hover:border-[#FF6154]`), active state (`bg-[#FF6154] border-[#FF6154] text-white`).
    *   Include scale tap feedback: `active:scale-90 transition-transform duration-100`.
*   **Task 2.3: Atom - Button (`src/components/atoms/Button.tsx`)**
    *   Variants: `primary` (signature orange), `secondary` (clean gray outline), `ghost` (transparent hover), `danger`.
    *   Support `size` ('sm', 'md', 'lg'), loading spinner icon, and icon prefix/suffix slots.
*   **Task 2.4: Atom - Badge, Avatar, Input, Skeleton**
    *   `src/components/atoms/Badge.tsx`: Topic indicator with subtle hover states.
    *   `src/components/atoms/Avatar.tsx`: Rounded image with lazy load and deterministic fallback initials.
    *   `src/components/atoms/Input.tsx` and `Textarea.tsx`: Custom focus styles with `#FF6154` ring.
    *   `src/components/atoms/Skeleton.tsx`: Shimmer placeholder for cards and details.

### Phase 3: Compound Molecules & Feature Components
**Goal**: Combine atoms into interactive components for feed rows, cards, galleries, and comment nodes.

*   **Task 3.1: Molecule - ProductCard (`src/components/molecules/ProductCard.tsx`)**
    *   Layout: Left logo thumbnail (48x48 on mobile, 64x64 on desktop), title, tagline, topic tags, comment counter icon, and right-aligned / bottom-aligned UpvoteButton.
    *   Click separation: Clicking the upvote button toggles upvote only; clicking anywhere else on the card navigates to `/posts/[slug]` or opens the modal.
*   **Task 3.2: Molecule - SearchBar (`src/components/molecules/SearchInput.tsx`)**
    *   Search input with search icon, clear button, and `Cmd+K` keyboard shortcut badge.
*   **Task 3.3: Molecule - MediaGallery (`src/components/molecules/MediaGallery.tsx`)**
    *   Horizontally scrolling preview on touch screens with snapping points; interactive lightbox or thumbnail switcher on desktop.
*   **Task 3.4: Molecule - CommentCard (`src/components/molecules/CommentCard.tsx`)**
    *   Displays user avatar, maker badge (if product author), relative timestamp, markdown-rendered comment body, comment upvote button, and nested reply toggle.
*   **Task 3.5: Molecule - TopicPillList (`src/components/molecules/TopicPillList.tsx`)**
    *   Scrollable horizontal tab row for quick filtering by tags (`All`, `AI`, `DevTools`, `Productivity`, `Design`).

### Phase 4: Domain Logic, Reactive State, and Specialized APIs
**Goal**: Orchestrate data synchronization, optimistic interactions, comment replies, and submission workflows.

*   **Task 4.1: Feed State Hook (`src/hooks/useProductsFeed.ts`)**
    *   Handles full text search across `name`, `tagline`, and `description`.
    *   Filter by topic category.
    *   Sort by Trending (Rank decay algorithm) vs. Newest.
    *   Transforms raw product list into date-bucketed groups (`Today`, `Yesterday`, etc.).
*   **Task 4.2: Upvote Engine Hook (`src/hooks/useUpvote.ts`)**
    *   Encapsulates optimistic upvote state, maintains local set of voted product IDs, and synchronizes with IndexedDB.
*   **Task 4.3: Discussion Tree Hook (`src/hooks/useComments.ts`)**
    *   Manages comment submission, nested reply creation, and comment upvoting with immediate UI rendering.
*   **Task 4.4: Submission Controller Hook (`src/hooks/useProductSubmission.ts`)**
    *   Validates URL formats, generates unique URL slug from name, and persists new product into IndexedDB.

### Phase 5: Complete Page/Screen Assembly & Responsive Shell
**Goal**: Assemble pages, implement intercepting routes for product details, and finalize mobile responsive navigation.

*   **Task 5.1: Navigation Shell & Layouts**
    *   `src/components/organisms/AppHeader.tsx`: Fixed desktop header with logo, search, topics, and "Submit" CTA.
    *   `src/components/organisms/BottomNav.tsx`: Fixed mobile bottom tab bar (360px–768px, `z-40`). Dynamically conditional or styled with `aria-hidden` / `hidden` when a detail sheet is active.
    *   `src/app/layout.tsx`: Root layout accepting `{ children, modal }: { children: React.ReactNode; modal: React.ReactNode }` and rendering `{children}{modal}`.
    *   `src/app/@modal/default.tsx`: Parallel route fallback exporting `export default function Default() { return null; }`.
*   **Task 5.2: Master Feed Page (`src/app/page.tsx`)**
    *   Integrates `TopicPillList`, `DateDivider`, and grouped `ProductCard` components.
    *   Right Sidebar: Displays "Trending Topics", "Top Makers of the Week", and "Launch Your Product" promo card.
*   **Task 5.3: Intercepting Product Detail Modal (`src/app/@modal/(.)posts/[slug]/page.tsx`) & Standalone Page (`src/app/posts/[slug]/page.tsx`)**
    *   Desktop: Clean backdrop dialog with close on Escape, media gallery, product description, maker cards, and full `CommentTree`.
    *   Mobile: Slide-up drawer with sticky bottom upvote bar.
*   **Task 5.4: Launch Submission Page (`src/app/submit/page.tsx`)**
    *   Step-by-step or clean single-view launch form (Name, Tagline, Logo URL, Demo Links, Topics).
    *   Live product card preview updating in real-time as user types.
*   **Task 5.5: End-to-End Ergonomic Validation**
    *   Audit touch targets on 360px (iPhone SE viewport).
    *   Verify keyboard accessibility: `Tab` indexing through product cards, `Enter` to open, `Space` on upvote buttons.
    *   Validate persistence: Reloading the browser preserves user upvotes, newly submitted products, and written comments.

---

## 8. Detailed File Specifications & Production Blueprints

### 8.1 Base Storage Adapter (`src/lib/db/idb-client.ts`)
```typescript
'use client';

import { Product, User, Topic, UpvoteRecord, CommentUpvoteRecord, Comment, Collection } from '@/types';
import { initialProducts, initialUsers, initialTopics } from './seed-data';

const DB_NAME = 'product_hunt_clone_db';
const DB_VERSION = 1;

export class AppDatabase {
  private db: IDBDatabase | null = null;
  private initPromise: Promise<boolean> | null = null;

  public async getDb(): Promise<IDBDatabase | null> {
    if (typeof window === 'undefined') return null;
    if (this.db) return this.db;
    if (!this.initPromise) {
      this.initPromise = this.init();
    }
    await this.initPromise;
    return this.db;
  }

  private init(): Promise<boolean> {
    if (typeof window === 'undefined') return Promise.resolve(false);

    return new Promise((resolve) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        if (!db.objectStoreNames.contains('products')) {
          const productStore = db.createObjectStore('products', { keyPath: 'id' });
          productStore.createIndex('slug', 'slug', { unique: true });
          productStore.createIndex('featuredAt', 'featuredAt', { unique: false });
        }

        if (!db.objectStoreNames.contains('users')) {
          const userStore = db.createObjectStore('users', { keyPath: 'id' });
          userStore.createIndex('username', 'username', { unique: true });
        }

        if (!db.objectStoreNames.contains('topics')) {
          db.createObjectStore('topics', { keyPath: 'id' });
        }

        if (!db.objectStoreNames.contains('upvotes')) {
          const upvoteStore = db.createObjectStore('upvotes', { keyPath: 'id' });
          upvoteStore.createIndex('user_product', ['userId', 'productId'], { unique: true });
          upvoteStore.createIndex('productId', 'productId', { unique: false });
        }

        if (!db.objectStoreNames.contains('commentUpvotes')) {
          const commentUpvoteStore = db.createObjectStore('commentUpvotes', { keyPath: 'id' });
          commentUpvoteStore.createIndex('user_comment', ['userId', 'commentId'], { unique: true });
          commentUpvoteStore.createIndex('commentId', 'commentId', { unique: false });
        }

        if (!db.objectStoreNames.contains('comments')) {
          const commentStore = db.createObjectStore('comments', { keyPath: 'id' });
          commentStore.createIndex('productId', 'productId', { unique: false });
          commentStore.createIndex('parentId', 'parentId', { unique: false });
        }

        if (!db.objectStoreNames.contains('collections')) {
          db.createObjectStore('collections', { keyPath: 'id' });
        }
      };

      request.onsuccess = async (event) => {
        this.db = (event.target as IDBOpenDBRequest).result;
        await this.ensureSeedData();
        resolve(true);
      };

      request.onerror = () => {
        console.warn('IndexedDB failed to open; falling back to in-memory/localStorage');
        resolve(false);
      };
    });
  }

  public async toggleProductUpvote(userId: string, productId: string): Promise<{ hasUpvoted: boolean; count: number }> {
    const db = await this.getDb();
    if (!db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const tx = db.transaction(['upvotes', 'products'], 'readwrite');
      const upvoteStore = tx.objectStore('upvotes');
      const productStore = tx.objectStore('products');
      const userProductIndex = upvoteStore.index('user_product');

      const checkReq = userProductIndex.get(IDBKeyRange.only([userId, productId]));

      checkReq.onsuccess = () => {
        const existingVote = checkReq.result;
        const productReq = productStore.get(productId);

        productReq.onsuccess = () => {
          const product = productReq.result as Product | undefined;
          if (!product) {
            tx.abort();
            return reject(new Error('Product not found'));
          }

          let hasUpvoted = false;
          if (existingVote) {
            upvoteStore.delete(existingVote.id);
            product.upvoteCount = Math.max(0, product.upvoteCount - 1);
            hasUpvoted = false;
          } else {
            upvoteStore.add({
              id: `upvote_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
              userId,
              productId,
              createdAt: new Date().toISOString(),
            });
            product.upvoteCount += 1;
            hasUpvoted = true;
          }

          productStore.put(product);

          tx.oncomplete = () => {
            resolve({ hasUpvoted, count: product.upvoteCount });
          };
          tx.onerror = () => reject(tx.error);
        };
      };
      checkReq.onerror = () => reject(checkReq.error);
    });
  }

  private async ensureSeedData(): Promise<void> {
    const products = await this.getAll<Product>('products');
    if (products.length === 0) {
      const tx = this.db!.transaction(['products', 'users', 'topics'], 'readwrite');
      const productStore = tx.objectStore('products');
      const userStore = tx.objectStore('users');
      const topicStore = tx.objectStore('topics');

      initialProducts.forEach((p) => productStore.add(p));
      initialUsers.forEach((u) => userStore.add(u));
      initialTopics.forEach((t) => topicStore.add(t));

      return new Promise((resolve) => {
        tx.oncomplete = () => resolve();
      });
    }
  }

  public async getAll<T>(storeName: string): Promise<T[]> {
    await this.isReady;
    if (!this.db) return [];

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result as T[]);
      req.onerror = () => reject(req.error);
    });
  }

  public async put<T>(storeName: string, item: T): Promise<void> {
    await this.isReady;
    if (!this.db) return;

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.put(item);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  public async delete(storeName: string, key: string): Promise<void> {
    await this.isReady;
    if (!this.db) return;

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }
}

export const dbClient = new AppDatabase();
```

### 8.2 Atomic Upvote Component (`src/components/atoms/UpvoteButton.tsx`)
```tsx
'use client';

import React from 'react';

interface UpvoteButtonProps {
  count: number;
  hasUpvoted: boolean;
  onUpvote: (e: React.MouseEvent<HTMLButtonElement>) => void;
  orientation?: 'vertical' | 'horizontal';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
}

export const UpvoteButton: React.FC<UpvoteButtonProps> = ({
  count,
  hasUpvoted,
  onUpvote,
  orientation = 'vertical',
  size = 'md',
  disabled = false,
}) => {
  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) {
      onUpvote(e);
    }
  };

  const isVertical = orientation === 'vertical';

  const baseStyles =
    'relative inline-flex items-center justify-center font-semibold rounded-lg transition-all duration-150 select-none border active:scale-95 focus:outline-none focus:ring-2 focus:ring-[#FF6154]/40';

  const colorStyles = hasUpvoted
    ? 'bg-[#FF6154] border-[#FF6154] text-white shadow-sm shadow-[#FF6154]/30'
    : 'bg-white hover:bg-gray-50 dark:bg-gray-800 dark:hover:bg-gray-700/80 border-gray-200 dark:border-gray-700 text-gray-800 dark:text-gray-200 hover:border-gray-300';

  const sizeStyles = {
    sm: isVertical ? 'w-11 h-14 py-1 text-xs min-h-[44px]' : 'h-11 px-3 text-xs gap-1.5 min-h-[44px]',
    md: isVertical ? 'w-14 min-h-[58px] py-1.5 text-xs' : 'h-11 px-3.5 text-sm gap-2 min-h-[44px]',
    lg: isVertical ? 'w-16 min-h-[66px] py-2 text-sm' : 'h-12 px-4 text-base gap-2.5 min-h-[48px]',
  }[size];

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      aria-label={`Upvote. Current count: ${count}`}
      aria-pressed={hasUpvoted}
      className={`${baseStyles} ${colorStyles} ${sizeStyles} ${
        isVertical ? 'flex-col' : 'flex-row'
      }`}
    >
      <svg
        className={`transition-transform duration-200 ${
          hasUpvoted ? 'fill-current' : 'fill-none stroke-current'
        } ${isVertical ? 'mb-0.5' : ''}`}
        width={size === 'sm' ? 12 : size === 'md' ? 14 : 16}
        height={size === 'sm' ? 12 : size === 'md' ? 14 : 16}
        viewBox="0 0 24 24"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 4L3 15h18L12 4z" />
      </svg>
      <span className="tabular-nums font-bold tracking-tight">
        {count >= 1000 ? `${(count / 1000).toFixed(1)}k` : count}
      </span>
    </button>
  );
};
```

### 8.3 Core Feed Product Card (`src/components/molecules/ProductCard.tsx`)
```tsx
'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Product } from '@/types';
import { UpvoteButton } from '@/components/atoms/UpvoteButton';
import { MessageSquare } from 'lucide-react';

interface ProductCardProps {
  product: Product;
  hasUpvoted: boolean;
  onUpvote: () => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  hasUpvoted,
  onUpvote,
}) => {
  return (
    <div className="group relative flex items-center justify-between p-3 sm:p-4 rounded-xl border border-gray-200/80 dark:border-gray-800 bg-white dark:bg-[#161B22] hover:border-gray-300 dark:hover:border-gray-700 transition-shadow duration-150 hover:shadow-sm">
      <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 flex-1 mr-3 sm:mr-4">
        {/* Product Thumbnail */}
        <Link
          href={`/posts/${product.slug}`}
          className="relative h-12 w-12 sm:h-14 sm:w-14 shrink-0 overflow-hidden rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-900"
        >
          <Image
            src={product.logoUrl}
            alt={`${product.name} icon`}
            fill
            sizes="(max-width: 640px) 48px, 56px"
            className="object-cover transition-transform duration-200 group-hover:scale-105"
          />
        </Link>

        {/* Info Column */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Link
              href={`/posts/${product.slug}`}
              className="text-sm sm:text-base font-bold text-gray-900 dark:text-gray-100 hover:text-[#FF6154] dark:hover:text-[#FF6154] transition-colors truncate"
            >
              {product.name}
            </Link>
            {product.topics?.[0] && (
              <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 capitalize">
                {product.topics[0].replace(/-/g, ' ')}
              </span>
            )}
          </div>

          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 line-clamp-1 mt-0.5">
            {product.tagline}
          </p>

          <div className="flex items-center gap-3 mt-1.5 text-xs text-gray-400">
            <Link
              href={`/posts/${product.slug}#comments`}
              className="flex items-center gap-1 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{product.commentCount}</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Upvote Touch Button */}
      <div className="shrink-0">
        {/* Desktop View: Vertical */}
        <div className="hidden sm:block">
          <UpvoteButton
            count={product.upvoteCount}
            hasUpvoted={hasUpvoted}
            onUpvote={onUpvote}
            orientation="vertical"
            size="md"
          />
        </div>

        {/* Mobile View: Horizontal touch Target (strictly >= 44x44px) */}
        <div className="sm:hidden">
          <UpvoteButton
            count={product.upvoteCount}
            hasUpvoted={hasUpvoted}
            onUpvote={onUpvote}
            orientation="horizontal"
            size="md"
          />
        </div>
      </div>
    </div>
  );
};
```

---

## 9. Verification & Acceptance Criteria

1.  **Strict Mobile Performance**:
    *   On 360px viewport width, zero horizontal overflow or clipping occurs.
    *   The `UpvoteButton` maintains a minimum hit box area of 44x44 points.
2.  **Optimistic State Reliability**:
    *   Tapping upvote increments vote count by `+1` instantly with zero layout shift.
    *   Tapping a second time decrements vote count by `-1` and removes active orange styling.
    *   Rapid spam clicks are debounced and resolved via state-lock guards.
3.  **Storage & Persistence Integrity**:
    *   Submitting a new product via `/submit` inserts the product into the active IndexedDB session.
    *   Navigating back to `/` displays the newly submitted product at the top of the "Today" bucket without needing a server restart or network round-trip.
4.  **Discussion Hierarchy**:
    *   Root comments accept direct replies, producing a visually indented thread (`border-l-2 pl-3`).
    *   Makers of the launched product display a distinct `[Maker]` badge next to their comment handles.