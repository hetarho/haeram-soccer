/**
 * Saves a world as the rows changed since the previous save, in one transaction (→SAVE-3). The
 * saver remembers what it last committed; a failed write leaves that memory, so the next save
 * writes the same changes again.
 */
import {
  deletionsSaved,
  pendingDeletions,
  type RecordStore,
  type StoredRow,
  type TableName,
} from '../../../../packages/contracts/src/record-store';
import type { World } from '../../../../packages/contracts/src/types';
import { SAVE_SCHEMA_VERSION, type RecordTable } from './saveSchema';
import { WORLD_TABLES, worldToRows } from './worldRows';

/** What one save wrote. */
export interface SaveStats {
  /** Rows put, cold ones included. */
  written: number;
  deleted: number;
  /** Rows the world held in memory. */
  rows: number;
}

/** The database metadata a save rewrites (→SAVE-2). */
export function worldMeta(w: World): Record<string, string> {
  return {
    schema_version: String(SAVE_SCHEMA_VERSION),
    engine: w.engine,
    catalog: w.catalog,
    catalog_hash: w.catalogHash,
    world_id: w.id,
    revision: String(w.revision),
  };
}

/** Keys by table; a row is found by its table and its own key, never a key built per row. */
type ByTable<T> = Map<TableName, T>;

function keysOf(sets: ByTable<Set<string>>, table: TableName): Set<string> {
  let keys = sets.get(table);
  if (!keys) sets.set(table, (keys = new Set()));
  return keys;
}

/** Tables whose `seq` is a memory position rather than an absolute array index. */
const POSITIONAL = new Set<TableName>([
  'world_field',
  'person',
  'squad',
  'player_record',
  'news_bucket',
]);

export class RowSaver {
  /** The rows last committed and still held in memory, by table and key. */
  private readonly written: ByTable<Map<string, StoredRow>> = new Map();
  /** Per positional table, the highest `seq` the store holds or this saver wrote. */
  private top: Map<TableName, number> | undefined;
  /** The keys the next save writes cold, by table. */
  private readonly cold: ByTable<Set<string>> = new Map();
  /** World fields this save writes with another value than memory holds (`setField`). */
  private readonly fields = new Map<string, unknown>();
  /** The positional tables the store holds cold rows of, read once and kept as saves add them. */
  private coldTables: Set<TableName> | undefined;

  constructor(private readonly store: RecordStore) {}

  private heldIn(table: TableName): Map<string, StoredRow> {
    let held = this.written.get(table);
    if (!held) this.written.set(table, (held = new Map()));
    return held;
  }

  /**
   * Takes `w`, the world just opened from the store, as this saver's last commit, so the next save
   * writes only what changed since (→SAVE-3). Each of its rows keeps the place (`seq`) the store
   * gives it; a row is compared by the text `w` writes, so a validation that only reorders a
   * record's keys rewrites nothing.
   */
  prime(w: World): void {
    const seqs: ByTable<Map<string, number>> = new Map();
    const legacyMatches: StoredRow[] = [];
    for (const table of WORLD_TABLES) {
      const held = new Map<string, number>();
      for (const stored of this.store.rows(table, { cold: false })) {
        held.set(stored.key, stored.seq);
        if (table === 'own_match' && stored.data.includes('"network"')) {
          const { material } = JSON.parse(stored.data) as World['ownMatches'][number];
          if (material && Object.hasOwn(material, 'network')) legacyMatches.push(stored);
        }
      }
      seqs.set(table, held);
    }
    for (const stored of worldToRows(w)) {
      const seq = seqs.get(stored.table)?.get(stored.key);
      if (seq !== undefined) this.heldIn(stored.table).set(stored.key, { ...stored, seq });
    }
    // Validation removed the retired pass network. Compare against its stored row so the next
    // successful write also removes it from the database that a normal export copies.
    for (const row of legacyMatches) this.heldIn('own_match').set(row.key, row);
  }

  /**
   * Marks records the current season no longer changes (→SAVE-32): the next save writes them cold,
   * and their absence from memory afterwards never deletes them. The marks last for that save only,
   * committed or not, so each save's movers mark afresh what has left play by then.
   */
  markCold(table: RecordTable, keys: Iterable<string>): void {
    const cold = keysOf(this.cold, table);
    for (const key of keys) cold.add(key);
  }

  /**
   * Writes world field `field` as `value` in the next save only, committed or not: a mover whose
   * records leave memory after the commit saves the base counting them in the same write
   * (→SAVE-3, →SAVE-32), and sets the field in memory once the write has committed. A field the
   * world does not hold yet is written after its other fields, where setting it later puts it.
   */
  setField(field: string, value: unknown): void {
    this.fields.set(field, value);
  }

  /** Writes the rows of `w` changed since the previous save, with its metadata, in one write. */
  save(w: World): SaveStats {
    try {
      return this.write(w);
    } finally {
      this.cold.clear();
      this.fields.clear();
    }
  }

  /** The rows of `w` with this save's field values (`setField`) in place. */
  private rowsOf(w: World): StoredRow[] {
    const rows = worldToRows(w);
    if (!this.fields.size) return rows;
    const pending = new Map(this.fields);
    const out = rows.map((stored) => {
      if (stored.table !== 'world_field' || !pending.has(stored.key)) return stored;
      const value = pending.get(stored.key);
      pending.delete(stored.key);
      return { ...stored, data: JSON.stringify(value) };
    });
    let position = rows.filter((stored) => stored.table === 'world_field').length;
    for (const [key, value] of pending)
      out.push({
        table: 'world_field',
        key,
        seq: position++,
        cold: false,
        data: JSON.stringify(value),
      });
    return out;
  }

  private write(w: World): SaveStats {
    const rows = this.stable(this.rowsOf(w));
    const put: StoredRow[] = [];
    const current: ByTable<Set<string>> = new Map();
    const cooled: ByTable<Set<string>> = new Map();
    for (const stored of rows) {
      if (this.cold.get(stored.table)?.has(stored.key)) {
        put.push({ ...stored, cold: true });
        keysOf(cooled, stored.table).add(stored.key);
        continue;
      }
      keysOf(current, stored.table).add(stored.key);
      const before = this.written.get(stored.table)?.get(stored.key);
      if (!before || before.seq !== stored.seq || before.data !== stored.data) put.push(stored);
    }
    const remove: { table: TableName; key: string }[] = [];
    const removed: ByTable<Set<string>> = new Map();
    for (const [table, held] of this.written) {
      const now = current.get(table);
      const gone = cooled.get(table);
      const cold = this.cold.get(table);
      for (const [key, before] of held) {
        if (now?.has(key) || gone?.has(key)) continue;
        // A record marked cold after leaving memory keeps its last committed row, now cold.
        if (cold?.has(key)) put.push({ ...before, cold: true });
        else {
          remove.push({ table, key });
          keysOf(removed, table).add(key);
        }
      }
    }
    // Records the engine deleted (→HIST-25): a row memory no longer holds, cold ones included,
    // which leave `written` once cold and so are not removed above.
    for (const gone of pendingDeletions(w)) {
      const { table, key } = gone;
      if (!current.get(table)?.has(key) && !cooled.get(table)?.has(key))
        if (!removed.get(table)?.has(key)) remove.push(gone);
    }
    this.store.write({ put, delete: remove, meta: worldMeta(w) });
    deletionsSaved(w);
    for (const stored of put) {
      if (stored.cold) {
        this.coldTables?.add(stored.table);
        this.written.get(stored.table)?.delete(stored.key);
      } else this.heldIn(stored.table).set(stored.key, stored);
    }
    for (const { table, key } of remove) this.written.get(table)?.delete(key);
    return { written: put.length, deleted: remove.length, rows: rows.length };
  }

  /**
   * Keeps each surviving record's committed `seq` while memory order allows, so removing one record
   * does not rewrite every record after it; a record brought back from its cold row keeps that
   * row's `seq` the same way, and a new or moved record takes the next free `seq`.
   */
  private stable(rows: StoredRow[]): StoredRow[] {
    const top = (this.top ??= this.storeTops());
    const last = new Map<TableName, number>();
    return rows.map((stored) => {
      if (!POSITIONAL.has(stored.table)) return stored;
      const previous = last.get(stored.table) ?? -1;
      const committed =
        this.written.get(stored.table)?.get(stored.key)?.seq ?? this.coldSeq(stored);
      const seq =
        committed !== undefined && committed > previous
          ? committed
          : Math.max(previous, top.get(stored.table) ?? -1) + 1;
      last.set(stored.table, seq);
      top.set(stored.table, Math.max(seq, top.get(stored.table) ?? -1));
      return seq === stored.seq ? stored : { ...stored, seq };
    });
  }

  /** The `seq` of `stored`'s cold row, when the store holds it cold (→SAVE-32). */
  private coldSeq(stored: StoredRow): number | undefined {
    this.coldTables ??= new Set(
      [...POSITIONAL].filter((table) => this.store.count(table, { cold: true, limit: 1 }) > 0),
    );
    if (!this.coldTables.has(stored.table)) return undefined;
    const row = this.store.get(stored.table, stored.key);
    return row?.cold ? row.seq : undefined;
  }

  private storeTops(): Map<TableName, number> {
    const top = new Map<TableName, number>();
    for (const table of WORLD_TABLES)
      if (POSITIONAL.has(table)) {
        const [highest] = this.store.rows(table, { descending: true, limit: 1 });
        if (highest) top.set(table, highest.seq);
      }
    return top;
  }
}
