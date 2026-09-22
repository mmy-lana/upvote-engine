'use client';

/**
 * Data access layer for the client-first storage engine.
 *
 * Views and hooks never touch IndexedDB directly: they call repository
 * functions, which own validation, slug generation, denormalized counter
 * maintenance and the SSR-safe empty-state fallbacks.
 */

import type {
  Collection,
  Comment,
  CommentUpvoteMutationResult,
  CreateCollectionInput,
  CreateCommentInput,
  CreateProductInput,
  ID,
  MakerLeaderboardEntry,
  Product,
  StorageSnapshot,
  Topic,
  TopicTrend,
  UpvoteMutationResult,
  User,
} from '@/types';

import { createRecordId, dbClient, isBrowserEnvironment } from './idb-client';
import { CURRENT_USER_ID, initialCurrentUser, initialTopics } from './seed-data';
import { generateUniqueSlug } from '@/lib/algorithms/slug';
import {
  getFirstErrorMessage,
  isTopicCategory,
  normalizeTopicSelection,
  normalizeWhitespace,
  validateCollectionName,
  validateCommentBody,
  validateProductSubmission,
} from '@/lib/utils/validators';

/** Slug collisions are resolved before insert; this bounds the retry loop anyway. */
const MAX_SLUG_ATTEMPTS = 5;

const EMPTY_SNAPSHOT: StorageSnapshot = {
  products: [],
  users: [],
  topics: initialTopics,
  comments: [],
  collections: [],
  upvotedProductIds: [],
  upvotedCommentIds: [],
  currentUser: initialCurrentUser,
  engine: 'indexeddb',
};

function toError(value: unknown, fallbackMessage: string): Error {
  if (value instanceof Error) return value;
  if (typeof value === 'string' && value.length > 0) return new Error(value);
  return new Error(fallbackMessage);
}

// ==========================================
// READS
// ==========================================

/** Everything the feed, detail views and submission flow need in one round trip. */
export async function getStorageSnapshot(): Promise<StorageSnapshot> {
  if (!isBrowserEnvironment()) return EMPTY_SNAPSHOT;

  await dbClient.ready();

  const [products, users, topics, comments, collections, upvotes, commentUpvotes] =
    await Promise.all([
      dbClient.getAll('products'),
      dbClient.getAll('users'),
      dbClient.getAll('topics'),
      dbClient.getAll('comments'),
      dbClient.getAll('collections'),
      dbClient.getAll('upvotes'),
      dbClient.getAll('commentUpvotes'),
    ]);

  const currentUser =
    users.find((user) => user.id === CURRENT_USER_ID) ?? initialCurrentUser;

  return {
    products,
    users,
    topics: topics.length > 0 ? topics : initialTopics,
    comments,
    collections,
    upvotedProductIds: upvotes
      .filter((record) => record.userId === currentUser.id)
      .map((record) => record.productId),
    upvotedCommentIds: commentUpvotes
      .filter((record) => record.userId === currentUser.id)
      .map((record) => record.commentId),
    currentUser,
    engine: dbClient.getEngineKind(),
  };
}

export async function getProducts(): Promise<Product[]> {
  if (!isBrowserEnvironment()) return [];
  return dbClient.getAll('products');
}

export async function getProductById(id: ID): Promise<Product | null> {
  if (!isBrowserEnvironment()) return null;
  return (await dbClient.get('products', id)) ?? null;
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  if (!isBrowserEnvironment()) return null;
  const matches = await dbClient.getAllByIndex('products', 'slug', slug);
  return matches[0] ?? null;
}

export async function getProductsByTopic(topic: string): Promise<Product[]> {
  // Guard the domain before touching storage: an unknown slug would otherwise
  // fall through to an empty list that is indistinguishable from a real
  // topic with no launches yet.
  if (!isTopicCategory(topic)) return [];
  const products = await getProducts();
  return products.filter(
    (product) => Array.isArray(product.topics) && product.topics.includes(topic),
  );
}

export async function getExistingSlugs(): Promise<Set<string>> {
  const products = await getProducts();
  return new Set(products.map((product) => product.slug));
}

export async function getUsers(): Promise<User[]> {
  if (!isBrowserEnvironment()) return [];
  return dbClient.getAll('users');
}

export async function getUsersMap(): Promise<Map<ID, User>> {
  const users = await getUsers();
  return new Map(users.map((user) => [user.id, user]));
}

export async function getUserById(id: ID): Promise<User | null> {
  if (!isBrowserEnvironment()) return null;
  return (await dbClient.get('users', id)) ?? null;
}

export async function getCurrentUser(): Promise<User> {
  if (!isBrowserEnvironment()) return initialCurrentUser;
  const stored = await dbClient.get('users', CURRENT_USER_ID);
  return stored ?? initialCurrentUser;
}

export async function getTopics(): Promise<Topic[]> {
  if (!isBrowserEnvironment()) return initialTopics;
  const topics = await dbClient.getAll('topics');
  return topics.length > 0 ? topics : initialTopics;
}

export async function getCommentsForProduct(productId: ID): Promise<Comment[]> {
  if (!isBrowserEnvironment()) return [];
  return dbClient.getAllByIndex('comments', 'productId', productId);
}

export async function getUpvotedProductIds(userId: ID): Promise<ID[]> {
  if (!isBrowserEnvironment()) return [];
  const records = await dbClient.getAllByIndex('upvotes', 'userId', userId);
  return records.map((record) => record.productId);
}

export async function getUpvotedCommentIds(userId: ID): Promise<ID[]> {
  if (!isBrowserEnvironment()) return [];
  const records = await dbClient.getAllByIndex('commentUpvotes', 'userId', userId);
  return records.map((record) => record.commentId);
}

export async function getCollections(userId: ID): Promise<Collection[]> {
  if (!isBrowserEnvironment()) return [];
  return dbClient.getAllByIndex('collections', 'userId', userId);
}

export async function getCollectionById(id: ID): Promise<Collection | null> {
  if (!isBrowserEnvironment()) return null;
  return (await dbClient.get('collections', id)) ?? null;
}

// ==========================================
// MUTATIONS
// ==========================================

/** Toggles the viewer's upvote and returns the authoritative counter. */
export async function toggleUpvoteInStorage(
  userId: ID,
  productId: ID,
): Promise<UpvoteMutationResult> {
  return dbClient.toggleProductUpvote(userId, productId);
}

export async function toggleCommentUpvoteInStorage(
  userId: ID,
  commentId: ID,
): Promise<CommentUpvoteMutationResult> {
  return dbClient.toggleCommentUpvote(userId, commentId);
}

/**
 * Persists a validated submission. The slug is derived from the product name and
 * checked against the live index, and the launcher's own upvote is registered so
 * the fresh card renders in the correct vote state.
 */
export async function createProductFromPayload(
  payload: CreateProductInput,
  authorId: ID = CURRENT_USER_ID,
): Promise<Product> {
  const validation = validateProductSubmission(payload);
  if (!validation.isValid) {
    throw new Error(
      getFirstErrorMessage(validation.errors) ?? 'The submission is incomplete.',
    );
  }

  const existingSlugs = await getExistingSlugs();
  const topics = normalizeTopicSelection(payload.topics);
  const makerIds = Array.from(
    new Set([authorId, ...payload.makerIds.filter((id) => id.trim().length > 0)]),
  );
  const mediaUrls = payload.mediaUrls
    .map((url) => url.trim())
    .filter((url) => url.length > 0)
    .slice(0, 5);
  const now = new Date().toISOString();

  let created: Product | null = null;
  let lastError: unknown = null;

  for (let attempt = 0; attempt < MAX_SLUG_ATTEMPTS && !created; attempt += 1) {
    const slug = generateUniqueSlug(payload.name, existingSlugs);
    existingSlugs.add(slug);

    const candidate: Product = {
      id: createRecordId('prd'),
      slug,
      name: normalizeWhitespace(payload.name),
      tagline: normalizeWhitespace(payload.tagline),
      description: payload.description.trim(),
      logoUrl: payload.logoUrl.trim(),
      websiteUrl: payload.websiteUrl.trim(),
      topics,
      makerIds,
      media: mediaUrls.map((url, index) => ({
        id: createRecordId('med'),
        type: 'image' as const,
        url,
        thumbnailUrl: url,
        altText: `${normalizeWhitespace(payload.name)} preview ${index + 1}`,
        order: index,
      })),
      upvoteCount: 0,
      commentCount: 0,
      status: payload.status ?? 'live',
      featuredAt: now,
      createdAt: now,
      updatedAt: now,
    };

    try {
      created = await dbClient.insertProduct(candidate);
    } catch (error) {
      lastError = error;
    }
  }

  if (!created) {
    throw toError(lastError, 'The product could not be saved to local storage.');
  }

  try {
    await dbClient.toggleProductUpvote(authorId, created.id);
  } catch (error) {
    console.warn(
      '[repository] Product saved, but the launcher upvote could not be recorded.',
      error,
    );
  }

  const refreshed = await dbClient.get('products', created.id);
  return refreshed ?? created;
}

export async function createComment(input: CreateCommentInput): Promise<Comment> {
  const validation = validateCommentBody(input.body);
  if (!validation.isValid) {
    throw new Error(validation.errors.body ?? 'The comment is invalid.');
  }

  const currentUser = await getCurrentUser();
  const now = new Date().toISOString();
  const comment: Comment = {
    id: createRecordId('cmt'),
    productId: input.productId,
    userId: currentUser.id,
    parentId: input.parentId,
    body: input.body.trim(),
    upvoteCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  return dbClient.insertComment(comment);
}

export async function createCollection(input: CreateCollectionInput): Promise<Collection> {
  const nameError = validateCollectionName(input.name);
  if (nameError) throw new Error(nameError);

  const now = new Date().toISOString();
  const collection: Collection = {
    id: createRecordId('col'),
    userId: input.userId,
    name: normalizeWhitespace(input.name),
    description: input.description?.trim() ?? '',
    isPrivate: input.isPrivate ?? false,
    productIds: Array.from(new Set(input.productIds ?? [])),
    createdAt: now,
    updatedAt: now,
  };

  await dbClient.put('collections', collection);
  return collection;
}

/** Adds or removes a product from a collection and returns the updated record. */
export async function toggleProductInCollection(
  collectionId: ID,
  productId: ID,
): Promise<Collection> {
  const collection = await getCollectionById(collectionId);
  if (!collection) {
    throw new Error(`Unknown collection "${collectionId}".`);
  }

  const hasProduct = collection.productIds.includes(productId);
  const updated: Collection = {
    ...collection,
    productIds: hasProduct
      ? collection.productIds.filter((id) => id !== productId)
      : [...collection.productIds, productId],
    updatedAt: new Date().toISOString(),
  };

  await dbClient.put('collections', updated);
  return updated;
}

export async function resetStorage(): Promise<void> {
  await dbClient.reset();
}

// ==========================================
// AGGREGATES
// ==========================================

/** "Top makers" sidebar ranking, scored by the upvotes their launches earned. */
export async function getMakerLeaderboard(limit = 5): Promise<MakerLeaderboardEntry[]> {
  const [products, users] = await Promise.all([getProducts(), getUsers()]);

  const entries = users
    .filter((user) => user.isMaker)
    .map<MakerLeaderboardEntry>((maker) => {
      const launches = products.filter((product) => product.makerIds.includes(maker.id));
      const bestProduct = launches.reduce<Product | null>(
        (best, product) =>
          best === null || product.upvoteCount > best.upvoteCount ? product : best,
        null,
      );

      return {
        maker,
        productCount: launches.length,
        totalUpvotes: launches.reduce((total, product) => total + product.upvoteCount, 0),
        bestProduct,
      };
    })
    .filter((entry) => entry.productCount > 0);

  return entries
    .sort((a, b) => {
      if (a.totalUpvotes !== b.totalUpvotes) return b.totalUpvotes - a.totalUpvotes;
      if (a.productCount !== b.productCount) return b.productCount - a.productCount;
      return a.maker.name.localeCompare(b.maker.name);
    })
    .slice(0, Math.max(0, limit));
}

/** Trending-topics sidebar data, including topics with no launches yet. */
export async function getTopicTrends(): Promise<TopicTrend[]> {
  const [products, topics] = await Promise.all([getProducts(), getTopics()]);

  return topics
    .map<TopicTrend>((topic) => {
      const matches = products.filter(
        (product) =>
          Array.isArray(product.topics) &&
          product.topics.includes(topic.slug as Product['topics'][number]),
      );

      return {
        topic,
        productCount: matches.length,
        totalUpvotes: matches.reduce((total, product) => total + product.upvoteCount, 0),
      };
    })
    .sort((a, b) => {
      if (a.totalUpvotes !== b.totalUpvotes) return b.totalUpvotes - a.totalUpvotes;
      if (a.productCount !== b.productCount) return b.productCount - a.productCount;
      return a.topic.name.localeCompare(b.topic.name);
    });
}
