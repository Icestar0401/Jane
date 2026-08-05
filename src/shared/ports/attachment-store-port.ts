/**
 * AttachmentStorePort — mandated by NFR-2.3.
 *
 * Binary storage abstracted from where the bytes live. The AWS move replaces the
 * implementation with S3 and changes no call site.
 *
 * `StorageRef` is deliberately OPAQUE. Callers cannot interpret it as a path, a
 * key, or a filename. That is the property which makes the swap invisible — if a
 * caller ever built a path from it, the abstraction would be decorative.
 */

export type StorageRef = string & { readonly __brand: 'StorageRef' };

export interface StoredObjectMeta {
  /** Date the owning entry belongs to, used for date-sharded layout (Q7:B). */
  readonly entryDate: string;
}

export interface AttachmentStorePort {
  /** Stores bytes and returns an opaque reference. */
  put(content: Buffer, meta: StoredObjectMeta): Promise<StorageRef>;
  /** Reads bytes back. Returns null when the reference points at nothing. */
  get(ref: StorageRef): Promise<Buffer | null>;
  /** Removes the bytes. Idempotent — deleting a missing object is not an error. */
  delete(ref: StorageRef): Promise<void>;
  /** Whether the object exists. Used to detect broken references. */
  exists(ref: StorageRef): Promise<boolean>;
}
