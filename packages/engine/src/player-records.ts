/**
 * Season-and-club records and the profiles every retained player link can still open. A record the
 * current season no longer changes may leave memory at a save (→SAVE-32): every read goes through
 * `playerRecordOf`, `hasPlayerRecord` or `lastPlayerMove`, which read its cold row, and every writer
 * through `playerRecord`, which brings it back first.
 */
import { ownMatchesFrom } from './own-matches';
import { archiveSummaries } from './archives';
import {
  deleteRecords,
  isDeleted,
  recordReader,
  recordStoreOf,
  type RecordReader,
  type StoredRow,
} from '../../contracts/src/record-store';
import type {
  MatchRecord,
  Player,
  PlayerMove,
  PlayerRecord,
  PlayerSeasonLine,
  World,
} from '../../contracts/src/types';
import { M } from './match/record';
import { markHistoric, personOf } from './person-reads';

type Records = NonNullable<World['playerRecords']>;
/**
 * Each world's cold player records parsed from its record store, by ID. A cold row is immutable
 * while it is cold, so a parse stands until the record is brought back (`restorePlayerRecord`).
 */
const coldRecords = new WeakMap<World, Map<string, PlayerRecord>>();
/** The cold row of `id` in `w`'s attached store, parsed once; rows memory holds are not read. */
function coldRecord(w: World, id: string, stored?: StoredRow): PlayerRecord | undefined {
  const store = recordStoreOf(w);
  if (!store || isDeleted(w, 'player_record', id)) return undefined;
  let parsed = coldRecords.get(w);
  const hit = parsed?.get(id);
  if (hit) return hit;
  const row = stored ?? store.get('player_record', id);
  if (!row?.cold) return undefined;
  const record = JSON.parse(row.data) as PlayerRecord;
  if (!parsed) coldRecords.set(w, (parsed = new Map()));
  parsed.set(id, record);
  return record;
}
/**
 * The record of player `id`, wherever the world keeps it: in memory first, else as a cold row of
 * the attached record store (→SAVE-32, →ARCH-36). A read only: change it through `playerRecord`.
 */
export function playerRecordOf(w: World, id: string): PlayerRecord | undefined {
  return w.playerRecords?.[id] ?? coldRecord(w, id);
}
/** Whether the world keeps a record of player `id`, in memory or as a cold row. */
export function hasPlayerRecord(w: World, id: string, read?: RecordReader): boolean {
  if (w.playerRecords?.[id]) return true;
  if (isDeleted(w, 'player_record', id)) return false;
  return !!(read ? read(id) : recordStoreOf(w)?.get('player_record', id))?.cold;
}
/** The last recorded move of player `id`, wherever his record is kept. */
export function lastPlayerMove(w: World, id: string): PlayerMove | undefined {
  return playerRecordOf(w, id)?.moves.at(-1);
}
/**
 * Brings the cold record of `id` back into `w.playerRecords` for a write (→SAVE-32): at the place
 * its stored `seq` gives it among the records memory holds, so every scan reads the records in the
 * order a world that never moved it would. A record already in memory is returned as it is; one the
 * world does not keep returns undefined. It is saved like any current record until it leaves
 * memory again.
 */
export function restorePlayerRecord(
  w: World,
  id: string,
  read?: RecordReader,
): PlayerRecord | undefined {
  const held = w.playerRecords?.[id];
  if (held) return held;
  const store = recordStoreOf(w);
  const stored = read ? read(id) : store?.get('player_record', id);
  if (!store || !stored?.cold || isDeleted(w, 'player_record', id)) return undefined;
  const record = coldRecord(w, id, stored)!;
  coldRecords.get(w)?.delete(id);
  // Memory holds records in stored `seq` order, then those not saved yet, which came after it.
  const records: Records = {};
  let placed = false;
  for (const [key, other] of Object.entries(w.playerRecords ?? {})) {
    if (!placed) {
      const seq = store.get('player_record', key)?.seq;
      if (seq === undefined || seq > stored.seq) {
        records[id] = record;
        placed = true;
      }
    }
    records[key] = other;
  }
  if (!placed) records[id] = record;
  w.playerRecords = records;
  return record;
}
/** The record of player `id` for a write: a cold one is brought back first, a missing one made. */
export function playerRecord(w: World, id: string, read?: RecordReader): PlayerRecord {
  return (
    restorePlayerRecord(w, id, read) ??
    ((w.playerRecords ??= {})[id] = { moves: [], lines: [], linked: false })
  );
}
/**
 * Whether `record` of player `id` may leave memory at a save (→SAVE-32): his person is not in
 * memory (none, or one without a current role, once `moveColdPeople` has run), no squad, own
 * squad, academy or free-agent pool holds him (`held`: a squad player below coaching grade 4 has
 * no person), and it holds no loan and no move of this season. Every scan of `w.playerRecords`
 * reads only loans or this season's moves, so moving the others out changes no outcome. It also
 * stays while it is neither linked nor retired, the records `settleAbsentPlayerRecords` may still
 * delete.
 */
export function isColdPlayerRecord(
  w: World,
  id: string,
  record: PlayerRecord,
  held: ReadonlySet<string> = heldPlayerIds(w),
  leaving: ReadonlySet<string> = NONE,
): boolean {
  return (
    (!w.people?.[id] || leaving.has(id)) &&
    !held.has(id) &&
    !record.loan &&
    !record.moves.some((move) => move.year === w.year) &&
    (!!record.linked || !!record.retired)
  );
}
/** Everyone a squad, our squad, our academy or the free-agent pool holds now. */
function heldPlayerIds(w: World): Set<string> {
  const ids = heldProfileIds(w);
  for (const p of w.academy?.players ?? []) ids.add(p.id);
  return ids;
}
const NONE: ReadonlySet<string> = new Set();
/**
 * The IDs of the records in memory that may leave it at a save (`isColdPlayerRecord`), with the
 * people `leaving` memory at the same save counted as gone already.
 */
export function coldPlayerRecordIds(w: World, leaving: ReadonlySet<string> = NONE): string[] {
  const held = heldPlayerIds(w);
  return Object.entries(w.playerRecords ?? {})
    .filter(([id, record]) => isColdPlayerRecord(w, id, record, held, leaving))
    .map(([id]) => id);
}
/** Removes `ids` from `w.playerRecords` once their rows are saved cold, keeping the others' order. */
export function releasePlayerRecords(w: World, ids: Iterable<string>) {
  const records = w.playerRecords;
  if (!records) return;
  for (const id of ids) delete records[id];
}

/**
 * Called by the writer of a retained identity link, never by a profile read: his record is linked
 * and his person, when the world keeps one, carries the historic mark (→HIST-25), the two kept in
 * step here.
 */
export function linkPlayer(w: World, id: string) {
  playerRecord(w, id).linked = true;
  markHistoric(w, id);
}

/**
 * The one retention test (→HIST-25): whether a retained record names player or person `id` — his
 * person's historic mark, or the link on the record of a player the world keeps no person for.
 */
export function isHistoric(w: World, id: string, record = playerRecordOf(w, id)): boolean {
  return !!personOf(w, id)?.historic || !!record?.linked;
}

/**
 * An own match names everyone in its line-ups, substitutes who never came on included, every
 * player with a line and its incidents (→HIST-25): each is linked and marked (highlights keep names
 * only). A line-up name alone marks a person the world keeps and gives no record to anyone else,
 * since the retained record keeps lines only for those who played.
 */
export function linkOwnMatchPlayers(
  w: World,
  match: MatchRecord,
  lineups: readonly (readonly { id: string }[])[] = [],
) {
  for (const line of match.players) linkPlayer(w, line.id);
  for (const incident of match.incidents ?? []) {
    if (incident.player) linkPlayer(w, incident.player);
    if (incident.other) linkPlayer(w, incident.other);
  }
  for (const lineup of lineups) for (const p of lineup) markHistoric(w, p.id);
}

/**
 * A closed season's archive names every place of its Ballon d'Or ranking, the podium and the places
 * below it (→PLAYER-27), and the leading scorers of our league (→HIST-13, whose list keeps names
 * only, so their identities come from the live table): each is linked and marked (→HIST-25).
 */
export function linkClosedSeason(
  w: World,
  ranking: readonly { id: string }[] = [],
  scorers: readonly string[] = [],
) {
  for (const place of ranking) linkPlayer(w, place.id);
  for (const id of scorers) linkPlayer(w, id);
}

/** Own departed rows remain profiles under the own-career retention rule. */
function heldProfileIds(w: World): Set<string> {
  return new Set([
    ...w.players.map((p) => p.id),
    ...Object.values(w.squads ?? {}).flatMap((players) => players.map((p) => p.id)),
    ...(w.freeAgents ?? []).map((p) => p.id),
  ]);
}

/** Absent-registry writer adoption recovers links only for profiles the legacy world still holds. */
export function restorePlayerLinks(w: World) {
  const available = heldProfileIds(w);
  const restore = (id: string | undefined) => {
    if (id && available.has(id)) linkPlayer(w, id);
  };
  for (const season of w.historyBase ? archiveSummaries(w) : w.history)
    for (const place of season.ballonDor ?? []) restore(place.id);
  for (const match of ownMatchesFrom(w, 0)) {
    for (const line of match.players) if (line.metrics[M.minutes]! > 0) restore(line.id);
    for (const incident of match.incidents ?? []) {
      restore(incident.player);
      restore(incident.other);
    }
  }
  for (const fact of w.transfers?.facts ?? []) restore(fact.player);
  for (const items of Object.values(w.newsJournal?.seasons ?? {}))
    for (const item of items) for (const id of item.players ?? []) restore(id);
}

const SEASON_LINE_BATCH_SIZE = 256;

/** The season's settled competitions share one line per player and club, including winter moves. */
export function closePlayerLines(w: World) {
  if (w.npcSeason?.year !== w.year) return;
  const playable = new Set(w.clubs.filter((c) => !c.representative).map((c) => c.id));
  const lines = new Map<string, Map<string, PlayerSeasonLine>>();
  for (const competition of w.npcSeason.competitions)
    for (const p of competition.players)
      for (const part of p.clubs) {
        if (!playable.has(part.club) || !part.appearances) continue;
        let clubs = lines.get(p.id);
        if (!clubs) lines.set(p.id, (clubs = new Map()));
        let line = clubs.get(part.club);
        if (!line) {
          line = { year: w.year, club: part.club, appearances: 0, goals: 0, assists: 0 };
          if (p.position === 'GK') {
            line.saves = 0;
            if (part.cleanSheets !== undefined) line.cleanSheets = 0;
          }
          clubs.set(part.club, line);
        }
        line.appearances += part.appearances;
        line.goals += part.metrics[M.goals]!;
        line.assists += part.metrics[M.assists]!;
        if (line.saves !== undefined) line.saves += part.metrics[M.saves]!;
        // If any competition predates tracking, the whole season's value remains unavailable.
        if (part.cleanSheets === undefined) delete line.cleanSheets;
        else if (line.cleanSheets !== undefined) line.cleanSheets += part.cleanSheets;
      }
  const batch: [string, Map<string, PlayerSeasonLine>][] = [];
  const writeLines = () => {
    const read = recordReader(w, 'player_record', () =>
      batch.filter(([id]) => !w.playerRecords?.[id]).map(([id]) => id),
    );
    for (const [id, clubs] of batch) {
      const record = playerRecord(w, id, read);
      record.lines = [
        ...(record.lines ?? []).filter((line) => line.year !== w.year),
        ...clubs.values(),
      ];
    }
    batch.length = 0;
  };
  for (const entry of lines) {
    batch.push(entry);
    if (batch.length === SEASON_LINE_BATCH_SIZE) writeLines();
  }
  if (batch.length) writeLines();
}

/**
 * Snapshot before annual development changes the last season's player (→HIST-23): every retiring
 * player keeps his last profile until the close decides whether he stays (`deleteLeftPlayerRecords`,
 * →HIST-25). Returns whether a retained record names him, the only players retirement news may
 * name; own rows have their own lifetime.
 */
export function retirePlayerRecord(w: World, p: Player, club?: string): boolean {
  // A retiring player is in play, so his record is in memory (`isColdPlayerRecord`).
  const kept = playerRecord(w, p.id);
  if (!kept.retired) {
    const profile = structuredClone(p);
    // A free agent extends Player for the pool; the retirement profile is the canonical Player.
    delete (profile as Player & { freeSince?: number }).freeSince;
    kept.retired = { year: w.year, ...(club ? { club } : {}), profile };
  }
  return isHistoric(w, p.id, kept) || w.players.some((own) => own.id === p.id);
}

/**
 * The close's one deletion by the mark (→HIST-25), for player records: a record goes with the
 * person `gone` deletes, and the record of a retired player the world keeps no person for goes
 * unless a retained record links him. Own players' rows and records of players still in play stay.
 * Cold records are read from the store and deleted at the next save (`deleteRecords`).
 */
export function deleteLeftPlayerRecords(w: World, gone: ReadonlySet<string>) {
  const own = new Set(w.players.map((p) => p.id));
  const leaves = (id: string, record: PlayerRecord) =>
    !own.has(id) && (gone.has(id) || (!!record.retired && !record.linked && !personOf(w, id)));
  const records = w.playerRecords ?? {};
  for (const [id, record] of Object.entries(records)) if (leaves(id, record)) delete records[id];
  const store = recordStoreOf(w);
  if (!store) return;
  const cold: string[] = [];
  for (const row of store.rows('player_record', { cold: true })) {
    if (records[row.key] || isDeleted(w, 'player_record', row.key)) continue;
    // A linked record is kept whoever he is, so its text is not parsed.
    if (!gone.has(row.key) && row.data.includes('"linked":true')) continue;
    if (leaves(row.key, JSON.parse(row.data) as PlayerRecord)) cold.push(row.key);
  }
  for (const id of cold) coldRecords.get(w)?.delete(id);
  deleteRecords(w, 'player_record', cold);
}

/**
 * T864 may have left unlinked move rows for someone already removed. Never invent his profile.
 * Memory holds every record this may delete: a cold one is linked or retired (`isColdPlayerRecord`).
 */
export function settleAbsentPlayerRecords(w: World) {
  const live = heldProfileIds(w);
  for (const [id, record] of Object.entries(w.playerRecords ?? {}))
    if (!live.has(id) && !record.retired && !isHistoric(w, id, record)) delete w.playerRecords![id];
}
