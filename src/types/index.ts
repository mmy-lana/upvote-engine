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
