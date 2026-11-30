import { describe, expect, it } from 'vitest';
import {
  attachRecordStore,
  isDeleted,
  type RecordChanges,
  type RecordStore,
} from '../../../../packages/contracts/src/record-store';
import type { PersonCareer, PlayerRecord, World } from '../../../../packages/contracts/src/types';
import {
  deleteLeavers,
  hasPerson,
  personIdsWithPrefix,
  personOf,
  restorePerson,
} from '../../../../packages/engine/src/person-careers';
import {
  hasPlayerRecord,
  playerRecordOf,
  restorePlayerRecord,
} from '../../../../packages/engine/src/player-records';
import { memoryRecordStore } from '../../../../tests/fixtures/node-sqlite';
import { squadPlayer } from '../runtime/clubProfile';
import { personCareer } from '../runtime/personCareer';
import { saveMovingCold } from './coldMovers';
import { RowSaver } from './rowSaver';
import { rowsToWorld, worldFacts } from './worldRows';

const person = (id: string, extra: Partial<PersonCareer> = {}): PersonCareer => ({
  id,
  name: id,
  born: 1900,
  position: 'CM',
  professionalism: 3,
  qualities: { understanding: 3, teaching: 3, judgement: 3 },
  playing: 'retired',
  employment: [],
  mentors: [],
  ...extra,
});
const retiredRecord = (linked = false): PlayerRecord => ({
  moves: [],
  lines: [{ year: 1959, club: 'c1', appearances: 30, goals: 2, assists: 1 }],
  linked,
  retired: { year: 1959, club: 'c1', profile: {} as never },
});
/**
 * A synthetic world: two unmarked retirees who left football, a marked retiree, a free agent, a
 * representative club's refill and a player without a person; not playable.
 */
function tinyWorld(): World {
  return {
    engine: '0.9.0',
    catalog: 'test-catalog',
    catalogHash: 'h1',
    id: 'world-1',
    revision: 1,
    year: 1960,
    calendar: { day: 0 },
    playerClub: 'c1',
    squads: {},
    clubs: [{ id: 'c1' }, { id: 'rep', representative: true }],
    players: [],
    ownMatches: [],
    history: [],
    events: [],
    people: {
      left1: person('left1'),
      marked: person('marked', { historic: true }),
      free: person('free', { playing: 'released' }),
      left2: person('left2'),
      'rep:vacancy:3:1930': person('rep:vacancy:3:1930'),
    },
    playerRecords: {
      left1: retiredRecord(),
      marked: retiredRecord(true),
      nobody: retiredRecord(),
      linkedNobody: retiredRecord(true),
      active: { moves: [], lines: [], linked: false },
    },
  } as unknown as World;
}
/** A store whose writes fail while `fail.now` holds. */
function failingStore(fail: { now: boolean }) {
  const inner = memoryRecordStore();
  const store: RecordStore = {
    ...inner,
    write(changes: RecordChanges) {
      if (fail.now) throw new Error('quota');
      inner.write(changes);
    },
  };
  return store;
}

describe('people who leave football without the mark are deleted at the close (→HIST-25)', () => {
  it('deletes them and their records in memory, keeping the marked and everyone in football', () => {
    const w = tinyWorld();
    expect([...deleteLeavers(w)].sort()).toEqual(['left1', 'left2']);
    expect(Object.keys(w.people!)).toEqual(['marked', 'free', 'rep:vacancy:3:1930']);
    expect(Object.keys(w.playerRecords!)).toEqual(['marked', 'linkedNobody', 'active']);
  });

  it('deletes the same people whether or not the career was saved in between (→ARCH-5)', () => {
    const plain = tinyWorld();
    deleteLeavers(plain);

    const store = memoryRecordStore();
    const w = attachRecordStore(tinyWorld(), store);
    const saver = new RowSaver(store);
    saver.save(w);
    // A save moves the retirees and their records out of memory (→SAVE-32).
    saveMovingCold(w, saver);
    expect(store.get('person', 'left1')?.cold).toBe(true);
    expect(store.get('player_record', 'nobody')?.cold).toBe(true);
    expect([...deleteLeavers(w)].sort()).toEqual(['left1', 'left2']);
    // Until the save every read treats the cold rows as gone.
    expect(isDeleted(w, 'person', 'left1')).toBe(true);
    expect(personOf(w, 'left1')).toBeUndefined();
    expect(hasPerson(w, 'left2')).toBe(false);
    expect(restorePerson(w, 'left1')).toBeUndefined();
    expect(personIdsWithPrefix(w, 'left')).toEqual(new Set());
    expect(playerRecordOf(w, 'nobody')).toBeUndefined();
    expect(hasPlayerRecord(w, 'left1')).toBe(false);
    expect(restorePlayerRecord(w, 'nobody')).toBeUndefined();
    expect(personOf(w, 'marked')?.historic).toBe(true);
    expect(playerRecordOf(w, 'linkedNobody')?.linked).toBe(true);
    expect(worldFacts(w)).toBe(worldFacts(plain));

    // The save deletes the cold rows explicitly; the reopened database holds none of them.
    const stats = saver.save(w);
    expect(stats.deleted).toBe(4);
    for (const key of ['left1', 'left2']) expect(store.get('person', key)).toBeUndefined();
    for (const key of ['left1', 'nobody']) expect(store.get('player_record', key)).toBeUndefined();
    expect(isDeleted(w, 'person', 'left1')).toBe(false);
    const reopened = rowsToWorld(store, { includeCold: true });
    expect(Object.keys(reopened.people!).sort()).toEqual(
      ['free', 'marked', 'rep:vacancy:3:1930'].sort(),
    );
    expect(Object.keys(reopened.playerRecords!).sort()).toEqual(
      ['active', 'linkedNobody', 'marked'].sort(),
    );
    expect(worldFacts(w)).toBe(worldFacts(plain));
    // A later save deletes nothing more.
    expect(saver.save(w)).toMatchObject({ written: 0, deleted: 0 });
  });

  it('keeps the deletions pending through a failed write and makes them at the next', () => {
    const fail = { now: false };
    const store = failingStore(fail);
    const w = attachRecordStore(tinyWorld(), store);
    const saver = new RowSaver(store);
    saver.save(w);
    saveMovingCold(w, saver);
    deleteLeavers(w);
    fail.now = true;
    expect(() => saver.save(w)).toThrow('quota');
    expect(store.get('person', 'left1')?.cold).toBe(true);
    expect(isDeleted(w, 'person', 'left1')).toBe(true);
    fail.now = false;
    saver.save(w);
    expect(store.get('person', 'left1')).toBeUndefined();
    expect(store.get('player_record', 'nobody')).toBeUndefined();
  });

  it('still opens every profile a retained record links once a save deleted the leavers', () => {
    const store = memoryRecordStore();
    const w = attachRecordStore(tinyWorld(), store);
    const saver = new RowSaver(store);
    saver.save(w);
    saveMovingCold(w, saver);
    deleteLeavers(w);
    saver.save(w);
    const reopened = attachRecordStore(rowsToWorld(store, { includeCold: false }), store);
    // A linked record or a marked person opens (host `player-profile` and `person-career`).
    for (const world of [w, reopened]) {
      expect(squadPlayer(world, 'marked')?.kind).toBe('retired');
      expect(squadPlayer(world, 'linkedNobody')?.kind).toBe('retired');
      expect(personCareer(world, 'marked')?.person.id).toBe('marked');
      // No retained record names the deleted, so nothing opens them.
      expect(personCareer(world, 'left1')).toBeUndefined();
      expect(playerRecordOf(world, 'nobody')).toBeUndefined();
    }
  });
});
