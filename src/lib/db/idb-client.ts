'use client';

/**
 * Typed IndexedDB adapter with a unified localStorage fallback bridge.
 *
 * - Every IndexedDB touch point lives behind lazy initialization so that no
 *   browser storage API is evaluated during server rendering.
 * - When IndexedDB is restricted (private windows, hardened profiles, blocked
 *   storage), the adapter transparently degrades to an in-memory store that is
 *   mirrored into `localStorage` under `ph_state_backup`.
 * - Vote mutations are committed inside a single readwrite transaction so the
 *   vote record and the denormalized counter can never drift apart.
 */

import type {
  Collection,
  Comment,
  CommentUpvoteMutationResult,
  CommentUpvoteRecord,
  ID,
  Product,
  StorageEngineKind,
  StorageStoreName,
  Topic,
  UpvoteMutationResult,
  UpvoteRecord,
  User,
} from '@/types';

import {
  initialCollections,
  initialCommentUpvotes,
  initialComments,
  initialTopics,
  initialUpvotes,
  initialUsers,
  initialProducts,
} from './seed-data';

export const DB_NAME = 'product_hunt_clone_db';
export const DB_VERSION = 1;
export const LOCAL_STORAGE_BACKUP_KEY = 'ph_state_backup';
export const INDEXED_DB_OPEN_TIMEOUT_MS = 4_000;
export const BACKUP_DEBOUNCE_MS = 250;
export const MAX_BACKUP_BYTES = 2_000_000;

export const UPVOTE_USER_PRODUCT_INDEX = 'user_product';
export const COMMENT_UPVOTE_USER_COMMENT_INDEX = 'user_comment';

/** Record shape stored in each object store, keyed by store name. */
export interface StoreRecordMap {
  products: Product;
  users: User;
  topics: Topic;
  upvotes: UpvoteRecord;
  commentUpvotes: CommentUpvoteRecord;
  comments: Comment;
  collections: Collection;
}

export interface StoreIndexDefinition {
  readonly name: string;
  readonly keyPath: string | readonly string[];
  readonly unique: boolean;
}

export interface StoreDefinition {
  readonly keyPath: string;
  readonly indexes: readonly StoreIndexDefinition[];
}

export const STORE_DEFINITIONS: Readonly<Record<StorageStoreName, StoreDefinition>> = {
  products: {
    keyPath: 'id',
    indexes: [
      { name: 'slug', keyPath: 'slug', unique: true },
      { name: 'featuredAt', keyPath: 'featuredAt', unique: false },
      { name: 'upvoteCount', keyPath: 'upvoteCount', unique: false },
    ],
  },
  users: {
    keyPath: 'id',
    indexes: [{ name: 'username', keyPath: 'username', unique: true }],
  },
  topics: {
    keyPath: 'id',
    indexes: [{ name: 'slug', keyPath: 'slug', unique: true }],
  },
  upvotes: {
    keyPath: 'id',
    indexes: [
      { name: UPVOTE_USER_PRODUCT_INDEX, keyPath: ['userId', 'productId'], unique: true },
      { name: 'productId', keyPath: 'productId', unique: false },
      { name: 'userId', keyPath: 'userId', unique: false },
    ],
  },
  commentUpvotes: {
    keyPath: 'id',
    indexes: [
      { name: COMMENT_UPVOTE_USER_COMMENT_INDEX, keyPath: ['userId', 'commentId'], unique: true },
      { name: 'commentId', keyPath: 'commentId', unique: false },
      { name: 'userId', keyPath: 'userId', unique: false },
    ],
  },
  comments: {
    keyPath: 'id',
    indexes: [
      { name: 'productId', keyPath: 'productId', unique: false },
      { name: 'parentId', keyPath: 'parentId', unique: false },
      { name: 'createdAt', keyPath: 'createdAt', unique: false },
    ],
  },
  collections: {
    keyPath: 'id',
    indexes: [{ name: 'userId', keyPath: 'userId', unique: false }],
  },
};

export const STORAGE_STORE_NAMES = Object.keys(STORE_DEFINITIONS) as StorageStoreName[];

const SEED_RECORDS: Readonly<Record<StorageStoreName, readonly unknown[]>> = {
  products: initialProducts,
  users: initialUsers,
  topics: initialTopics,
  upvotes: initialUpvotes,
  commentUpvotes: initialCommentUpvotes,
  comments: initialComments,
  collections: initialCollections,
};

interface StorageBackup {
  version: number;
  savedAt: string;
  stores: Partial<Record<StorageStoreName, unknown[]>>;
}

export function isBrowserEnvironment(): boolean {
  return typeof window !== 'undefined';
}

export function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

/** Collision-resistant record id for locally created rows. */
export function createRecordId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${random}`;
}

function asError(value: unknown, fallbackMessage: string): Error {
  if (value instanceof Error) return value;
  if (typeof value === 'string' && value.length > 0) return new Error(value);
  return new Error(fallbackMessage);
}

function keyPathSegments(keyPath: string | readonly string[]): readonly string[] {
  return Array.isArray(keyPath) ? keyPath : [keyPath as string];
}

/**
 * Fallback reads and writes hand out copies, exactly like IndexedDB's structured
 * clone, so callers can never mutate stored records by holding a reference.
 */
function cloneRecord<T>(record: T): T {
  if (typeof structuredClone === 'function') return structuredClone(record);
  return JSON.parse(JSON.stringify(record)) as T;
}

export class AppDatabase {
  private db: IDBDatabase | null = null;

  private initPromise: Promise<StorageEngineKind> | null = null;

  private engine: StorageEngineKind = 'indexeddb';

  private fallback = new Map<StorageStoreName, Map<string, unknown>>();

  private listeners = new Set<() => void>();

  private backupTimer: ReturnType<typeof setTimeout> | null = null;

  private storageListenerAttached = false;

  /**
   * Set when the localStorage bridge could not persist the session (quota
   * exhaustion or a restricted profile) so the UI can stop promising durability.
   */
  private persistenceErrorMessage: string | null = null;

  /** Which persistence engine is currently serving this session. */
  public getEngineKind(): StorageEngineKind {
    return this.engine;
  }

  /** Reactive subscription used by hooks to re-read after any committed mutation. */
  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Ensures the database is open and seeded. Safe to call repeatedly. */
  public async ready(): Promise<StorageEngineKind> {
    if (!isBrowserEnvironment()) return this.engine;
    if (!this.initPromise) {
      this.initPromise = this.initialize();
    }
    return this.initPromise;
  }

  /** Lazily initialized IndexedDB handle. Resolves to `null` when IndexedDB is unavailable. */
  public async getDb(): Promise<IDBDatabase | null> {
    if (!isBrowserEnvironment()) return null;
    await this.ready();
    return this.db;
  }

  private async initialize(): Promise<StorageEngineKind> {
    if (!hasIndexedDb()) {
      await this.activateFallback('IndexedDB is not available in this environment.');
      return this.engine;
    }

    try {
      const db = await this.openIndexedDb();
      this.db = db;
      this.engine = 'indexeddb';
      db.onversionchange = () => {
        db.close();
        this.db = null;
        this.initPromise = null;
      };

      await this.seedIndexedDb(db);
      this.attachStorageListener();
      await this.persistBackup();
      this.emit();
      return this.engine;
    } catch (error) {
      await this.activateFallback(
        error instanceof Error ? error.message : 'IndexedDB failed to open.',
      );
      return this.engine;
    }
  }

  private async activateFallback(reason: string): Promise<void> {
    console.warn(
      `[storage] Falling back to the localStorage bridge (${reason}). ` +
        'Upvotes, comments and submissions stay available for this session.',
    );
    this.db = null;
    this.engine = 'local-fallback';
    this.hydrateFallback(true);
    this.attachStorageListener();
    await this.persistBackup();
    this.emit();
  }

  private openIndexedDb(): Promise<IDBDatabase> {
    return new Promise<IDBDatabase>((resolve, reject) => {
      let settled = false;

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        reject(new Error(`IndexedDB open timed out after ${INDEXED_DB_OPEN_TIMEOUT_MS}ms.`));
      }, INDEXED_DB_OPEN_TIMEOUT_MS);

      const finish = (action: () => void) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        action();
      };

      let request: IDBOpenDBRequest;
      try {
        request = indexedDB.open(DB_NAME, DB_VERSION);
      } catch (error) {
        finish(() => reject(asError(error, 'indexedDB.open threw before returning a request.')));
        return;
      }

      request.onupgradeneeded = (event) => {
        const upgradeRequest = event.target as IDBOpenDBRequest;
        this.createSchema(upgradeRequest.result, upgradeRequest.transaction);
      };

      request.onsuccess = (event) => {
        const connection = (event.target as IDBOpenDBRequest).result;
        finish(() => resolve(connection));
      };

      request.onerror = () => {
        finish(() => reject(asError(request.error, 'IndexedDB open request failed.')));
      };

      request.onblocked = () => {
        console.warn(
          '[storage] IndexedDB upgrade is blocked by another open tab; waiting for the timeout.',
        );
      };
    });
  }

  private createSchema(db: IDBDatabase, upgradeTransaction: IDBTransaction | null): void {
    STORAGE_STORE_NAMES.forEach((storeName) => {
      const definition = STORE_DEFINITIONS[storeName];
      const store = db.objectStoreNames.contains(storeName)
        ? (upgradeTransaction?.objectStore(storeName) ?? null)
        : db.createObjectStore(storeName, { keyPath: definition.keyPath });

      if (!store) return;

      definition.indexes.forEach((index) => {
        if (store.indexNames.contains(index.name)) return;
        store.createIndex(index.name, index.keyPath as string | string[], {
          unique: index.unique,
        });
      });
    });
  }

  private async seedIndexedDb(db: IDBDatabase): Promise<void> {
    const counts = await Promise.all(
      STORAGE_STORE_NAMES.map((storeName) => this.countInDb(db, storeName)),
    );
    const emptyStores = STORAGE_STORE_NAMES.filter((_, index) => counts[index] === 0);

    if (emptyStores.length === 0) return;

    await new Promise<void>((resolve, reject) => {
      let isSettled = false;
      let failure: Error | null = null;
      const tx = db.transaction(emptyStores, 'readwrite');

      const rejectOnce = (err: Error) => {
        if (isSettled) return;
        isSettled = true;
        reject(err);
      };

      const resolveOnce = () => {
        if (isSettled) return;
        isSettled = true;
        resolve();
      };

      tx.oncomplete = () => resolveOnce();
      tx.onerror = () =>
        rejectOnce(failure ?? asError(tx.error, 'Seed transaction failed.'));
      tx.onabort = () =>
        rejectOnce(failure ?? asError(tx.error, 'Seed transaction aborted.'));

      emptyStores.forEach((storeName) => {
        const store = tx.objectStore(storeName);
        SEED_RECORDS[storeName].forEach((record) => {
          store.put(record);
        });
      });
    });
  }

  private countInDb(db: IDBDatabase, storeName: StorageStoreName): Promise<number> {
    return new Promise<number>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const request = tx.objectStore(storeName).count();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () =>
        reject(asError(request.error, `count("${storeName}") failed.`));
    });
  }

  private fallbackStoreRaw(storeName: StorageStoreName): Map<string, unknown> {
    const existing = this.fallback.get(storeName);
    if (existing) return existing;

    const created = new Map<string, unknown>();
    this.fallback.set(storeName, created);
    return created;
  }

  private fallbackKey(storeName: StorageStoreName, record: unknown): string {
    const [firstSegment] = keyPathSegments(STORE_DEFINITIONS[storeName].keyPath);
    const value = (record as Record<string, unknown>)[firstSegment];
    return String(value);
  }

  private fallbackValues<K extends StorageStoreName>(storeName: K): StoreRecordMap[K][] {
    return Array.from(this.fallbackStoreRaw(storeName).values()).map((record) =>
      cloneRecord(record as StoreRecordMap[K]),
    );
  }

  private hydrateFallback(preferBackup: boolean): void {
    const backupStores = preferBackup ? this.readBackup() : null;

    STORAGE_STORE_NAMES.forEach((storeName) => {
      const store = this.fallbackStoreRaw(storeName);
      store.clear();

      const records = backupStores?.[storeName] ?? SEED_RECORDS[storeName];
      records.forEach((record) => {
        store.set(this.fallbackKey(storeName, record), cloneRecord(record));
      });
    });
  }

  private readBackup(): Partial<Record<StorageStoreName, unknown[]>> | null {
    if (!isBrowserEnvironment()) return null;

    try {
      const raw = window.localStorage.getItem(LOCAL_STORAGE_BACKUP_KEY);
      if (!raw) return null;

      // The backup is user-writable storage: validate its shape instead of
      // trusting the parsed JSON, or a hand-edited payload would hydrate the
      // fallback with nulls and break every downstream record read.
      const parsed = JSON.parse(raw) as Partial<StorageBackup> | null;
      if (!parsed || typeof parsed !== 'object') return null;
      if (
        parsed.version !== DB_VERSION ||
        typeof parsed.stores !== 'object' ||
        parsed.stores === null
      ) {
        return null;
      }

      const validStores: Partial<Record<StorageStoreName, unknown[]>> = {};
      for (const storeName of STORAGE_STORE_NAMES) {
        const storeData = parsed.stores[storeName];
        if (Array.isArray(storeData)) {
          validStores[storeName] = storeData.filter(
            (item: unknown) => typeof item === 'object' && item !== null,
          );
        }
      }

      return validStores;
    } catch (error) {
      console.warn('[storage] Unable to read the localStorage backup; using seed data.', error);
      return null;
    }
  }

  /**
   * Mirrors every store into `localStorage` so a reload can recover the session.
   *
   * Only the fallback engine needs this: with a working IndexedDB connection the
   * snapshot would duplicate the whole database into a ~5MB origin quota on the
   * main thread after every mutation, for no recovery benefit.
   */
  public async persistBackup(): Promise<void> {
    if (!isBrowserEnvironment() || this.engine !== 'local-fallback') return;

    const stores: Partial<Record<StorageStoreName, unknown[]>> = {};
    for (const storeName of STORAGE_STORE_NAMES) {
      stores[storeName] = await this.readAllRaw(storeName);
    }

    const payload: StorageBackup = {
      version: DB_VERSION,
      savedAt: new Date().toISOString(),
      stores,
    };

    try {
      const serialized = JSON.stringify(payload);
      if (serialized.length > MAX_BACKUP_BYTES) {
        console.warn(
          `[storage] Skipping localStorage backup: payload of ${serialized.length} bytes exceeds the ${MAX_BACKUP_BYTES} byte budget.`,
        );
        if (this.engine === 'local-fallback') {
          this.emitPersistenceFailure(
            'Local storage quota limit reached. Older data may not persist.',
          );
        }
        return;
      }
      window.localStorage.setItem(LOCAL_STORAGE_BACKUP_KEY, serialized);
    } catch (error) {
      console.warn('[storage] Unable to write the localStorage backup.', error);
      if (this.engine === 'local-fallback') {
        this.emitPersistenceFailure(
          'Browser storage is full or restricted. Changes will not be saved.',
        );
      }
    }
  }

  /** Latest persistence failure, or `null` when the last backup was written. */
  public getPersistenceError(): string | null {
    return this.persistenceErrorMessage;
  }

  public clearPersistenceError(): void {
    this.persistenceErrorMessage = null;
    this.emit();
  }

  private emitPersistenceFailure(message: string): void {
    this.persistenceErrorMessage = message;
    this.emit();
  }

  private scheduleBackup(): void {
    if (!isBrowserEnvironment()) return;
    if (this.backupTimer) clearTimeout(this.backupTimer);

    this.backupTimer = setTimeout(() => {
      this.backupTimer = null;
      void this.persistBackup();
    }, BACKUP_DEBOUNCE_MS);
  }

  private attachStorageListener(): void {
    if (!isBrowserEnvironment() || this.storageListenerAttached) return;

    window.addEventListener('storage', (event) => {
      if (event.key !== LOCAL_STORAGE_BACKUP_KEY) return;
      if (this.engine === 'local-fallback') {
        this.hydrateFallback(true);
      }
      this.emit();
    });

    this.storageListenerAttached = true;
  }

  private emit(): void {
    this.listeners.forEach((listener) => {
      try {
        listener();
      } catch (error) {
        console.error('[storage] A change listener threw while handling a commit.', error);
      }
    });
  }

  private commitSideEffects(): void {
    // IndexedDB commits are already durable; only the fallback engine has to be
    // mirrored into localStorage.
    if (this.engine === 'local-fallback') {
      this.scheduleBackup();
    }
    this.emit();
  }

  private async readAllRaw(storeName: StorageStoreName): Promise<unknown[]> {
    if (this.engine === 'indexeddb' && this.db) {
      return this.getAllFromDb(this.db, storeName);
    }
    return Array.from(this.fallbackStoreRaw(storeName).values());
  }

  private getAllFromDb(db: IDBDatabase, storeName: StorageStoreName): Promise<unknown[]> {
    return new Promise<unknown[]>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const request = tx.objectStore(storeName).getAll();
      request.onsuccess = () => resolve(request.result as unknown[]);
      request.onerror = () =>
        reject(asError(request.error, `getAll("${storeName}") failed.`));
    });
  }

  private matchesIndex(
    storeName: StorageStoreName,
    record: unknown,
    indexName: string,
    value: ID | readonly ID[],
  ): boolean {
    const index = STORE_DEFINITIONS[storeName].indexes.find(
      (candidate) => candidate.name === indexName,
    );
    if (!index) return false;

    const segments = keyPathSegments(index.keyPath);
    const source = record as Record<string, unknown>;

    if (segments.length > 1) {
      if (!Array.isArray(value)) return false;
      const composite = value as readonly ID[];
      return segments.every((segment, position) => source[segment] === composite[position]);
    }

    const [segment] = segments;
    if (Array.isArray(value)) return false;
    return source[segment] === value;
  }

  // ==========================================
  // GENERIC STORE ACCESS
  // ==========================================

  public async getAll<K extends StorageStoreName>(storeName: K): Promise<StoreRecordMap[K][]> {
    await this.ready();

    if (this.engine === 'indexeddb' && this.db) {
      return (await this.getAllFromDb(this.db, storeName)) as StoreRecordMap[K][];
    }

    return this.fallbackValues(storeName);
  }

  public async get<K extends StorageStoreName>(
    storeName: K,
    key: ID,
  ): Promise<StoreRecordMap[K] | undefined> {
    await this.ready();

    if (this.engine === 'indexeddb' && this.db) {
      const db = this.db;
      return new Promise<StoreRecordMap[K] | undefined>((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const request = tx.objectStore(storeName).get(key);
        request.onsuccess = () => resolve(request.result as StoreRecordMap[K] | undefined);
        request.onerror = () =>
          reject(asError(request.error, `get("${storeName}", "${key}") failed.`));
      });
    }

    const stored = this.fallbackStoreRaw(storeName).get(key) as StoreRecordMap[K] | undefined;
    return stored === undefined ? undefined : cloneRecord(stored);
  }

  public async getAllByIndex<K extends StorageStoreName>(
    storeName: K,
    indexName: string,
    value: ID | readonly ID[],
  ): Promise<StoreRecordMap[K][]> {
    await this.ready();

    if (this.engine === 'indexeddb' && this.db) {
      const db = this.db;
      return new Promise<StoreRecordMap[K][]>((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const index = tx.objectStore(storeName).index(indexName);
        const query = Array.isArray(value)
          ? IDBKeyRange.only(value as ID[])
          : IDBKeyRange.only(value);
        const request = index.getAll(query);
        request.onsuccess = () => resolve(request.result as StoreRecordMap[K][]);
        request.onerror = () =>
          reject(
            asError(request.error, `getAllByIndex("${storeName}", "${indexName}") failed.`),
          );
      });
    }

    return this.fallbackValues(storeName).filter((record) =>
      this.matchesIndex(storeName, record, indexName, value),
    );
  }

  public async count(storeName: StorageStoreName): Promise<number> {
    await this.ready();

    if (this.engine === 'indexeddb' && this.db) {
      return this.countInDb(this.db, storeName);
    }

    return this.fallbackStoreRaw(storeName).size;
  }

  public async put<K extends StorageStoreName>(
    storeName: K,
    record: StoreRecordMap[K],
  ): Promise<void> {
    await this.ready();

    if (this.engine === 'indexeddb' && this.db) {
      const db = this.db;
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(asError(tx.error, `put("${storeName}") failed.`));
        tx.onabort = () => reject(asError(tx.error, `put("${storeName}") aborted.`));
        tx.objectStore(storeName).put(record);
      });
    } else {
      this.fallbackStoreRaw(storeName).set(
        this.fallbackKey(storeName, record),
        cloneRecord(record),
      );
    }

    this.commitSideEffects();
  }

  public async putMany<K extends StorageStoreName>(
    storeName: K,
    records: readonly StoreRecordMap[K][],
  ): Promise<void> {
    if (records.length === 0) return;
    await this.ready();

    if (this.engine === 'indexeddb' && this.db) {
      const db = this.db;
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(asError(tx.error, `putMany("${storeName}") failed.`));
        tx.onabort = () => reject(asError(tx.error, `putMany("${storeName}") aborted.`));
        const store = tx.objectStore(storeName);
        records.forEach((record) => store.put(record));
      });
    } else {
      const store = this.fallbackStoreRaw(storeName);
      records.forEach((record) =>
        store.set(this.fallbackKey(storeName, record), cloneRecord(record)),
      );
    }

    this.commitSideEffects();
  }

  public async remove(storeName: StorageStoreName, key: ID): Promise<void> {
    await this.ready();

    if (this.engine === 'indexeddb' && this.db) {
      const db = this.db;
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(asError(tx.error, `delete("${storeName}") failed.`));
        tx.onabort = () => reject(asError(tx.error, `delete("${storeName}") aborted.`));
        tx.objectStore(storeName).delete(key);
      });
    } else {
      this.fallbackStoreRaw(storeName).delete(key);
    }

    this.commitSideEffects();
  }

  public async clear(storeName: StorageStoreName): Promise<void> {
    await this.ready();

    if (this.engine === 'indexeddb' && this.db) {
      const db = this.db;
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(asError(tx.error, `clear("${storeName}") failed.`));
        tx.onabort = () => reject(asError(tx.error, `clear("${storeName}") aborted.`));
        tx.objectStore(storeName).clear();
      });
    } else {
      this.fallbackStoreRaw(storeName).clear();
    }

    this.commitSideEffects();
  }

  // ==========================================
  // DOMAIN OPERATIONS
  // ==========================================

  /**
   * Atomically toggles a product upvote: the `upvotes` record and the
   * denormalized `products.upvoteCount` commit inside one transaction.
   */
  public async toggleProductUpvote(userId: ID, productId: ID): Promise<UpvoteMutationResult> {
    await this.ready();

    if (this.engine !== 'indexeddb' || !this.db) {
      return this.toggleProductUpvoteInFallback(userId, productId);
    }

    const db = this.db;
    const result = await new Promise<UpvoteMutationResult>((resolve, reject) => {
      let isSettled = false;
      let failure: Error | null = null;
      let outcome: UpvoteMutationResult | null = null;

      const tx = db.transaction(['upvotes', 'products'], 'readwrite');
      const upvoteStore = tx.objectStore('upvotes');
      const productStore = tx.objectStore('products');

      const rejectOnce = (err: Error) => {
        if (isSettled) return;
        isSettled = true;
        reject(err);
      };

      const resolveOnce = (val: UpvoteMutationResult) => {
        if (isSettled) return;
        isSettled = true;
        resolve(val);
      };

      tx.oncomplete = () => {
        if (outcome) {
          resolveOnce(outcome);
          return;
        }
        rejectOnce(failure ?? new Error('Upvote transaction completed without an outcome.'));
      };
      tx.onerror = () => rejectOnce(failure ?? asError(tx.error, 'Upvote transaction failed.'));
      tx.onabort = () => rejectOnce(failure ?? asError(tx.error, 'Upvote transaction aborted.'));

      const lookup = upvoteStore.index(UPVOTE_USER_PRODUCT_INDEX).get([userId, productId]);
      lookup.onerror = () => {
        failure = asError(lookup.error, 'Unable to read the existing upvote record.');
        // Without an explicit abort the transaction would sit idle and the
        // promise would never settle, wedging every later mutation on this store.
        try {
          tx.abort();
        } catch {
          // Already finished or aborted: the terminal handler owns the rejection.
        }
      };

      lookup.onsuccess = () => {
        const existing = lookup.result as UpvoteRecord | undefined;
        const productRequest = productStore.get(productId);

        productRequest.onerror = () => {
          failure = asError(productRequest.error, `Unable to read product "${productId}".`);
          try {
            tx.abort();
          } catch {
            // Already finished or aborted.
          }
        };

        productRequest.onsuccess = () => {
          const product = productRequest.result as Product | undefined;
          if (!product) {
            failure = new Error(`Cannot upvote unknown product "${productId}".`);
            try {
              tx.abort();
            } catch {
              // Already finished or aborted.
            }
            return;
          }

          if (existing) {
            upvoteStore.delete(existing.id);
            product.upvoteCount = Math.max(0, product.upvoteCount - 1);
            outcome = {
              productId,
              hasUpvoted: false,
              newUpvoteCount: product.upvoteCount,
            };
          } else {
            upvoteStore.add({
              id: createRecordId('upvote'),
              userId,
              productId,
              createdAt: new Date().toISOString(),
            } satisfies UpvoteRecord);
            product.upvoteCount += 1;
            outcome = {
              productId,
              hasUpvoted: true,
              newUpvoteCount: product.upvoteCount,
            };
          }

          productStore.put(product);
        };
      };
    });

    this.commitSideEffects();
    return result;
  }

  private async toggleProductUpvoteInFallback(
    userId: ID,
    productId: ID,
  ): Promise<UpvoteMutationResult> {
    const upvoteStore = this.fallbackStoreRaw('upvotes');
    const productStore = this.fallbackStoreRaw('products');

    const stored = productStore.get(productId) as Product | undefined;
    if (!stored) {
      throw new Error(`Cannot upvote unknown product "${productId}".`);
    }
    const product = cloneRecord(stored);

    const existing = Array.from(upvoteStore.values()).find(
      (record) =>
        (record as UpvoteRecord).userId === userId &&
        (record as UpvoteRecord).productId === productId,
    ) as UpvoteRecord | undefined;

    if (existing) {
      upvoteStore.delete(existing.id);
      product.upvoteCount = Math.max(0, product.upvoteCount - 1);
      productStore.set(product.id, product);
      this.commitSideEffects();
      return { productId, hasUpvoted: false, newUpvoteCount: product.upvoteCount };
    }

    const record: UpvoteRecord = {
      id: createRecordId('upvote'),
      userId,
      productId,
      createdAt: new Date().toISOString(),
    };
    upvoteStore.set(record.id, record);
    product.upvoteCount += 1;
    productStore.set(product.id, product);
    this.commitSideEffects();
    return { productId, hasUpvoted: true, newUpvoteCount: product.upvoteCount };
  }

  /** Atomically toggles a comment upvote alongside `comments.upvoteCount`. */
  public async toggleCommentUpvote(
    userId: ID,
    commentId: ID,
  ): Promise<CommentUpvoteMutationResult> {
    await this.ready();

    if (this.engine !== 'indexeddb' || !this.db) {
      return this.toggleCommentUpvoteInFallback(userId, commentId);
    }

    const db = this.db;
    const result = await new Promise<CommentUpvoteMutationResult>((resolve, reject) => {
      let isSettled = false;
      let failure: Error | null = null;
      let outcome: CommentUpvoteMutationResult | null = null;

      const tx = db.transaction(['commentUpvotes', 'comments'], 'readwrite');
      const commentUpvoteStore = tx.objectStore('commentUpvotes');
      const commentStore = tx.objectStore('comments');

      const rejectOnce = (err: Error) => {
        if (isSettled) return;
        isSettled = true;
        reject(err);
      };

      const resolveOnce = (val: CommentUpvoteMutationResult) => {
        if (isSettled) return;
        isSettled = true;
        resolve(val);
      };

      tx.oncomplete = () => {
        if (outcome) {
          resolveOnce(outcome);
          return;
        }
        rejectOnce(failure ?? new Error('Comment upvote transaction completed without an outcome.'));
      };
      tx.onerror = () =>
        rejectOnce(failure ?? asError(tx.error, 'Comment upvote transaction failed.'));
      tx.onabort = () =>
        rejectOnce(failure ?? asError(tx.error, 'Comment upvote transaction aborted.'));

      const lookup = commentUpvoteStore
        .index(COMMENT_UPVOTE_USER_COMMENT_INDEX)
        .get([userId, commentId]);

      lookup.onerror = () => {
        failure = asError(lookup.error, 'Unable to read the existing comment upvote record.');
        try {
          tx.abort();
        } catch {
          // Already finished or aborted.
        }
      };

      lookup.onsuccess = () => {
        const existing = lookup.result as CommentUpvoteRecord | undefined;
        const commentRequest = commentStore.get(commentId);

        commentRequest.onerror = () => {
          failure = asError(commentRequest.error, `Unable to read comment "${commentId}".`);
          try {
            tx.abort();
          } catch {
            // Already finished or aborted.
          }
        };

        commentRequest.onsuccess = () => {
          const comment = commentRequest.result as Comment | undefined;
          if (!comment) {
            failure = new Error(`Cannot upvote unknown comment "${commentId}".`);
            try {
              tx.abort();
            } catch {
              // Already finished or aborted.
            }
            return;
          }

          if (existing) {
            commentUpvoteStore.delete(existing.id);
            comment.upvoteCount = Math.max(0, comment.upvoteCount - 1);
            outcome = {
              commentId,
              hasUpvoted: false,
              newUpvoteCount: comment.upvoteCount,
            };
          } else {
            commentUpvoteStore.add({
              id: createRecordId('comment_upvote'),
              userId,
              commentId,
              createdAt: new Date().toISOString(),
            } satisfies CommentUpvoteRecord);
            comment.upvoteCount += 1;
            outcome = {
              commentId,
              hasUpvoted: true,
              newUpvoteCount: comment.upvoteCount,
            };
          }

          commentStore.put(comment);
        };
      };
    });

    this.commitSideEffects();
    return result;
  }

  private async toggleCommentUpvoteInFallback(
    userId: ID,
    commentId: ID,
  ): Promise<CommentUpvoteMutationResult> {
    const upvoteStore = this.fallbackStoreRaw('commentUpvotes');
    const commentStore = this.fallbackStoreRaw('comments');

    const stored = commentStore.get(commentId) as Comment | undefined;
    if (!stored) {
      throw new Error(`Cannot upvote unknown comment "${commentId}".`);
    }
    const comment = cloneRecord(stored);

    const existing = Array.from(upvoteStore.values()).find(
      (record) =>
        (record as CommentUpvoteRecord).userId === userId &&
        (record as CommentUpvoteRecord).commentId === commentId,
    ) as CommentUpvoteRecord | undefined;

    if (existing) {
      upvoteStore.delete(existing.id);
      comment.upvoteCount = Math.max(0, comment.upvoteCount - 1);
      commentStore.set(comment.id, comment);
      this.commitSideEffects();
      return { commentId, hasUpvoted: false, newUpvoteCount: comment.upvoteCount };
    }

    const record: CommentUpvoteRecord = {
      id: createRecordId('comment_upvote'),
      userId,
      commentId,
      createdAt: new Date().toISOString(),
    };
    upvoteStore.set(record.id, record);
    comment.upvoteCount += 1;
    commentStore.set(comment.id, comment);
    this.commitSideEffects();
    return { commentId, hasUpvoted: true, newUpvoteCount: comment.upvoteCount };
  }

  /**
   * Inserts a product, rejecting when the slug index already holds that slug so
   * two concurrent submissions can never silently overwrite each other.
   */
  public async insertProduct(product: Product): Promise<Product> {
    await this.ready();

    if (this.engine !== 'indexeddb' || !this.db) {
      const store = this.fallbackStoreRaw('products');
      const duplicate = Array.from(store.values()).some(
        (record) => (record as Product).slug === product.slug,
      );
      if (duplicate) {
        throw new Error(`A product with the slug "${product.slug}" already exists.`);
      }
      store.set(product.id, cloneRecord(product));
      this.commitSideEffects();
      return product;
    }

    const db = this.db;
    await new Promise<void>((resolve, reject) => {
      let isSettled = false;
      let failure: Error | null = null;
      const tx = db.transaction('products', 'readwrite');
      const store = tx.objectStore('products');

      const rejectOnce = (err: Error) => {
        if (isSettled) return;
        isSettled = true;
        reject(err);
      };

      const resolveOnce = () => {
        if (isSettled) return;
        isSettled = true;
        resolve();
      };

      tx.oncomplete = () => resolveOnce();
      tx.onerror = () => rejectOnce(failure ?? asError(tx.error, 'Insert product transaction failed.'));
      tx.onabort = () => rejectOnce(failure ?? asError(tx.error, 'Insert product transaction aborted.'));

      const lookup = store.index('slug').get(product.slug);
      lookup.onerror = () => {
        failure = asError(lookup.error, 'Unable to check slug availability.');
        try {
          tx.abort();
        } catch {
          // Already-finished transactions cannot abort; the recorded failure above still rejects.
        }
      };
      lookup.onsuccess = () => {
        if (lookup.result) {
          failure = new Error(`A product with the slug "${product.slug}" already exists.`);
          try {
            tx.abort();
          } catch {}
          return;
        }
        store.put(product);
      };
    });

    this.commitSideEffects();
    return product;
  }

  /**
   * Inserts a comment and increments `products.commentCount` in the same
   * transaction so the feed counter always matches the discussion.
   */
  public async insertComment(comment: Comment): Promise<Comment> {
    await this.ready();

    if (this.engine !== 'indexeddb' || !this.db) {
      const commentStore = this.fallbackStoreRaw('comments');
      const productStore = this.fallbackStoreRaw('products');

      const storedProduct = productStore.get(comment.productId) as Product | undefined;
      if (!storedProduct) {
        throw new Error(`Cannot comment on unknown product "${comment.productId}".`);
      }
      if (comment.parentId && !commentStore.has(comment.parentId)) {
        throw new Error(`Cannot reply to unknown comment "${comment.parentId}".`);
      }

      const product = cloneRecord(storedProduct);
      commentStore.set(comment.id, cloneRecord(comment));
      product.commentCount += 1;
      productStore.set(product.id, product);
      this.commitSideEffects();
      return comment;
    }

    const db = this.db;
    await new Promise<void>((resolve, reject) => {
      let isSettled = false;
      let failure: Error | null = null;
      const tx = db.transaction(['comments', 'products'], 'readwrite');
      const commentStore = tx.objectStore('comments');
      const productStore = tx.objectStore('products');

      const rejectOnce = (err: Error) => {
        if (isSettled) return;
        isSettled = true;
        reject(err);
      };

      const resolveOnce = () => {
        if (isSettled) return;
        isSettled = true;
        resolve();
      };

      tx.oncomplete = () => resolveOnce();
      tx.onerror = () => rejectOnce(failure ?? asError(tx.error, 'Comment transaction failed.'));
      tx.onabort = () => rejectOnce(failure ?? asError(tx.error, 'Comment transaction aborted.'));

      const productRequest = productStore.get(comment.productId);
      productRequest.onerror = () => {
        failure = asError(productRequest.error, 'Unable to read the target product.');
        try {
          tx.abort();
        } catch {
          // Already-finished transactions cannot abort; the recorded failure above still rejects.
        }
      };
      productRequest.onsuccess = () => {
        const product = productRequest.result as Product | undefined;
        if (!product) {
          failure = new Error(`Cannot comment on unknown product "${comment.productId}".`);
          try {
            tx.abort();
          } catch {}
          return;
        }

        if (comment.parentId) {
          const parentRequest = commentStore.get(comment.parentId);
          parentRequest.onerror = () => {
            failure = asError(parentRequest.error, 'Unable to read the parent comment.');
            try {
              tx.abort();
            } catch {}
          };
          parentRequest.onsuccess = () => {
            if (!parentRequest.result) {
              failure = new Error(`Cannot reply to unknown comment "${comment.parentId}".`);
              try {
                tx.abort();
              } catch {}
              return;
            }
            commentStore.add(comment);
            product.commentCount += 1;
            productStore.put(product);
          };
          return;
        }

        commentStore.add(comment);
        product.commentCount += 1;
        productStore.put(product);
      };
    });

    this.commitSideEffects();
    return comment;
  }

  /** Clears every store and restores the curated seed set. */
  public async reset(): Promise<void> {
    await this.ready();

    if (this.engine === 'indexeddb' && this.db) {
      const db = this.db;
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORAGE_STORE_NAMES, 'readwrite');
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(asError(tx.error, 'Reset transaction failed.'));
        tx.onabort = () => reject(asError(tx.error, 'Reset transaction aborted.'));
        STORAGE_STORE_NAMES.forEach((storeName) => tx.objectStore(storeName).clear());
      });
      await this.seedIndexedDb(db);
    } else {
      if (isBrowserEnvironment()) {
        try {
          window.localStorage.removeItem(LOCAL_STORAGE_BACKUP_KEY);
        } catch (error) {
          console.warn('[storage] Unable to clear the localStorage backup.', error);
        }
      }
      this.fallback.clear();
      this.hydrateFallback(false);
    }

    await this.persistBackup();
    this.emit();
  }
}

export const dbClient = new AppDatabase();

/** Lazily initializes and returns the shared IndexedDB connection (null outside the browser). */
export async function getDbClient(): Promise<IDBDatabase | null> {
  return dbClient.getDb();
}

/** Clears all local data and re-seeds the curated demo set. */
export async function resetDatabase(): Promise<void> {
  await dbClient.reset();
}
