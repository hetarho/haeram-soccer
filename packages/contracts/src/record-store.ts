/**
 * The record-store port (→ARCH-36): the engine reads and writes persisted rows only through these
 * domain operations. It is synchronous inside the engine worker and names no SQL or SQLite; the
 * SQLite adapter (`apps/web/src/adapters/sqlRecordStore.ts`) implements it, and tests reach the
 * same schema through `tests/fixtures/node-sqlite.ts`.
 */

/** Every persisted table of a game database (→SAVE-2). */
export type TableName =
  | 'meta'
  | 'world_field'
  | 'person'
  | 'squad'
  | 'player_record'
  | 'own_match'
  | 'season_archive'
  | 'event'
  | 'news_bucket';

/** One persisted record: `data` is the JSON text of the record; the rest are its index columns. */
export interface StoredRow {
  table: TableName;
  key: string;
  /** The stable order every multi-row read follows (→ARCH-36). */
  seq: number;
  /** A record the current season no longer changes (→SAVE-32). */
  cold: boolean;
  data: string;
  year?: number;
  opponent?: string;
  kind?: string;
  id?: string;
}

/** A multi-row read's filter; every bound is inclusive. */
export interface RowFilter {
  cold?: boolean;
  year?: number;
  opponent?: string;
  kindPrefix?: string;
  /** A record's own stable ID column, where its table has one. */
  id?: string;
  seqFrom?: number;
  seqTo?: number;
  limit?: number;
  descending?: boolean;
}

/** One save's changed rows, applied in one transaction (→SAVE-3). */
export interface RecordChanges {
  put: StoredRow[];
  delete: { table: TableName; key: string }[];
  meta?: Record<string, string>;
}

export interface RecordStore {
  get(table: TableName, key: string): StoredRow | undefined;
  /** The point-read answer for each distinct requested key, in request order. */
  getMany?(table: TableName, keys: Iterable<string>): ReadonlyMap<string, StoredRow | undefined>;
  has(table: TableName, key: string): boolean;
  /** Keys starting with `prefix`, in `seq` order. */
  keysWithPrefix(table: TableName, prefix: string): string[];
  /** Rows matching `filter`, in `seq` order (descending when asked). */
  rows(table: TableName, filter?: RowFilter): StoredRow[];
  count(table: TableName, filter?: RowFilter): number;
  /** Applies every change or none. */
  write(changes: RecordChanges): void;
  meta(): Record<string, string>;
  close(): void;
}

const stores = new WeakMap<object, RecordStore>();

/** Attaches the store a world reads its out-of-memory records from; returns the world. */
export function attachRecordStore<W extends object>(w: W, store: RecordStore): W {
  stores.set(w, store);
  return w;
}

/** The store attached to `w`, if any. */
export function recordStoreOf(w: object): RecordStore | undefined {
  return stores.get(w);
}

export type RecordReader = (key: string) => StoredRow | undefined;

/** Prefetch known keys for one read. Point-only stores and other keys use the existing lookup. */
export function recordReader(
  w: object,
  table: TableName,
  keys: () => Iterable<string>,
): RecordReader | undefined {
  const store = recordStoreOf(w);
  if (!store?.getMany) return undefined;
  const rows = store.getMany(table, keys());
  return (key) => (rows.has(key) ? rows.get(key) : store.get(table, key));
}

/**
 * Each world's records deleted from its game database but not yet saved (→HIST-25): the next
 * committed save deletes their rows, cold ones included, through `RecordChanges.delete`. Until
 * then every read treats them as gone (`isDeleted`).
 */
const deletions = new WeakMap<object, Map<TableName, Set<string>>>();

/** Deletes records `keys` of `table` from `w`'s game database at its next committed save. */
export function deleteRecords(w: object, table: TableName, keys: Iterable<string>) {
  let byTable = deletions.get(w);
  for (const key of keys) {
    if (!byTable) deletions.set(w, (byTable = new Map()));
    let set = byTable.get(table);
    if (!set) byTable.set(table, (set = new Set()));
    set.add(key);
  }
}

/** Whether record `key` of `table` is deleted from `w` and only waits for the next save. */
export function isDeleted(w: object, table: TableName, key: string): boolean {
  return !!deletions.get(w)?.get(table)?.has(key);
}

/** The records deleted from `w` that the next save deletes, by table in deletion order. */
export function pendingDeletions(w: object): { table: TableName; key: string }[] {
  const out: { table: TableName; key: string }[] = [];
  for (const [table, keys] of deletions.get(w) ?? [])
    for (const key of keys) out.push({ table, key });
  return out;
}

/** Forgets `w`'s pending deletions once a committed save has deleted their rows. */
export function deletionsSaved(w: object) {
  deletions.delete(w);
}

/** A deep copy of `w` that reads the same store as `w`, with the same deletions pending. */
export function cloneWorld<W extends object>(w: W): W {
  const copy = structuredClone(w);
  const store = stores.get(w);
  if (store) stores.set(copy, store);
  const pending = deletions.get(w);
  if (pending)
    deletions.set(
      copy,
      new Map([...pending].map(([table, keys]) => [table, new Set(keys)] as const)),
    );
  return copy;
}
