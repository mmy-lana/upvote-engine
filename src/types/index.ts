export type ID = string;
export type Timestamp = string;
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
  iconName: string;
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
  featuredAt: Timestamp;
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
  parentId: ID | null;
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

// ==========================================
// 3. STORAGE ENGINE CONTRACTS
// ==========================================

/** Every object store provisioned by the persistence layer. */
export type StorageStoreName =
  | 'products'
  | 'users'
  | 'topics'
  | 'upvotes'
  | 'commentUpvotes'
  | 'comments'
  | 'collections';

/**
 * Which persistence engine is currently serving reads and writes.
 * `indexeddb` is the primary engine, `local-fallback` is the in-memory +
 * localStorage bridge used when IndexedDB is restricted (private windows,
 * hardened browsers, quota-exhausted origins).
 */
export type StorageEngineKind = 'indexeddb' | 'local-fallback';

/** Hydration payload consumed by the feed, detail, and submission views. */
export interface StorageSnapshot {
  products: Product[];
  users: User[];
  topics: Topic[];
  comments: Comment[];
  collections: Collection[];
  upvotedProductIds: ID[];
  upvotedCommentIds: ID[];
  currentUser: User;
  engine: StorageEngineKind;
}

export interface CommentUpvoteMutationResult {
  commentId: ID;
  hasUpvoted: boolean;
  newUpvoteCount: number;
}

export interface CreateProductInput extends ProductSubmissionPayload {
  /** User credited as the launcher. Defaults to the signed-in maker. */
  authorId?: ID;
  status?: Product['status'];
}

export interface CreateCommentInput {
  productId: ID;
  userId: ID;
  parentId: ID | null;
  body: string;
}

export interface CreateCollectionInput {
  userId: ID;
  name: string;
  description?: string;
  isPrivate?: boolean;
  productIds?: ID[];
}

export interface MakerLeaderboardEntry {
  maker: User;
  productCount: number;
  totalUpvotes: number;
  bestProduct: Product | null;
}

export interface TopicTrend {
  topic: Topic;
  productCount: number;
  totalUpvotes: number;
}

// ==========================================
// 4. VALIDATION CONTRACTS
// ==========================================

export type ProductSubmissionField =
  | 'name'
  | 'tagline'
  | 'description'
  | 'websiteUrl'
  | 'logoUrl'
  | 'mediaUrls'
  | 'topics'
  | 'makerIds';

export interface ValidationResult<Field extends string> {
  isValid: boolean;
  errors: Partial<Record<Field, string>>;
}

export type ProductSubmissionValidation = ValidationResult<ProductSubmissionField>;
export type CommentValidation = ValidationResult<'body'>;
