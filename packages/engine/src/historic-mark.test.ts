import { describe, expect, it } from 'vitest';
import { attachRecordStore, type StoredRow } from '../../contracts/src/record-store';
import type { PersonCareer, PlayerRecord, World } from '../../contracts/src/types';
import { personCareerSchema } from '../../contracts/src/schema';
import { memoryRecordStore } from '../../../tests/fixtures/node-sqlite';
import {
  deriveHistoricMarks,
  markHistoric,
  personOf,
  restorePeople,
  restorePerson,
} from './person-careers';
import { isHistoric, linkPlayer } from './player-records';

const person = (id: string, extra: Partial<PersonCareer> = {}): PersonCareer => ({
  id,
  name: id,
  born: 1950,
  position: 'CM',
  professionalism: 3,
  qualities: { understanding: 3, teaching: 3, judgement: 3 },
  playing: 'retired',
  employment: [],
  mentors: [],
  ...extra,
});
const row = (table: 'person' | 'player_record', key: string, seq: number, data: unknown) =>
  ({ table, key, seq, cold: true, data: JSON.stringify(data) }) satisfies StoredRow;
/** A synthetic world holding `held` in memory and `cold` rows in its store; nothing simulated. */
function world(held: PersonCareer[], cold: StoredRow[], extra: Partial<World> = {}) {
  const w = {
    playerClub: 'own',
    people: Object.fromEntries(held.map((p) => [p.id, p])),
    ...extra,
  } as unknown as World;
  const store = memoryRecordStore();
  store.write({
    put: [...held.map((p, seq) => ({ ...row('person', p.id, seq * 2, p), cold: false })), ...cold],
    delete: [],
  });
  return attachRecordStore(w, store);
}
const record = (linked: boolean): PlayerRecord => ({ moves: [], lines: [], linked });

describe('the historic mark (→HIST-25)', () => {
  it('turns on once, restoring a cold person first, and never off', () => {
    const w = world([person('a')], [row('person', 'b', 1, person('b'))]);
    expect(markHistoric(w, 'b')).toBe(true);
    expect(w.people!.b!.historic).toBe(true);
    expect(Object.keys(w.people!)).toEqual(['a', 'b']);
    expect(markHistoric(w, 'b')).toBe(true);
    expect(w.people!.b!.historic).toBe(true);
    expect(markHistoric(w, 'nobody')).toBe(false);
    expect(w.people!.a!.historic).toBeUndefined();
  });

  it('is written only when on: the strict schema takes true or absence', () => {
    expect(personCareerSchema.safeParse(person('a', { historic: true })).success).toBe(true);
    expect(personCareerSchema.safeParse(person('a')).success).toBe(true);
    expect(personCareerSchema.safeParse({ ...person('a'), historic: false }).success).toBe(false);
  });

  it('linkPlayer links the record and marks the person; the mark alone keeps him', () => {
    const w = world([person('p', { playing: 'active', club: 'own' })], []);
    linkPlayer(w, 'p');
    expect(w.playerRecords!.p!.linked).toBe(true);
    expect(w.people!.p!.historic).toBe(true);
    // A player without a person keeps the link alone.
    linkPlayer(w, 'q');
    expect(w.playerRecords!.q!.linked).toBe(true);
    expect(isHistoric(w, 'q')).toBe(true);
    // A marked person keeps an unlinked record historic.
    w.people!.r = person('r', { historic: true });
    expect(isHistoric(w, 'r', record(false))).toBe(true);
    expect(isHistoric(w, 'nobody')).toBe(false);
  });

  it('restores many cold people in the order restoring them one by one gives', () => {
    const cold = [5, 1, 3].map((seq) => row('person', `c${seq}`, seq, person(`c${seq}`)));
    const held = [person('h0'), person('h2'), person('h4'), person('h6')];
    const one = world(held, cold);
    for (const id of ['c5', 'c1', 'c3']) restorePerson(one, id);
    const many = world(structuredClone(held), cold);
    restorePeople(many, ['c5', 'c1', 'c3', 'h2', 'missing']);
    expect(Object.keys(many.people!)).toEqual(Object.keys(one.people!));
    expect(Object.keys(many.people!)).toEqual(['h0', 'c1', 'h2', 'c3', 'h4', 'c5', 'h6']);
  });
});

describe('deriving an earlier career’s marks once (→SAVE-10)', () => {
  it('marks whom its retained links name, cold or held, and nobody else', () => {
    const ownJob = { role: 'assistant' as const, club: 'own', from: { year: 1960, day: 0 } };
    const otherJob = { ...ownJob, club: 'rival' };
    const held = [
      person('former', { formerOwn: true }),
      person('career', { ownCareer: [] }),
      person('coach', { employment: [ownJob] }),
      person('stranger', { employment: [otherJob] }),
      person('linked'),
      person('manager'),
    ];
    const cold = [
      row('person', 'coldFormer', 1, person('coldFormer', { formerOwn: true })),
      row('person', 'coldLinked', 3, person('coldLinked')),
      row('person', 'coldStranger', 5, person('coldStranger')),
      row('player_record', 'coldLinked', 0, record(true)),
      row('player_record', 'coldStranger', 1, record(false)),
    ];
    const w = world(held, cold, {
      playerRecords: { linked: record(true), stranger: record(false), noPerson: record(true) },
      managerHistory: { tenures: [{ person: 'manager' }, { manager: 'm' }] },
    } as unknown as Partial<World>);
    const marked = ['former', 'career', 'coach', 'linked', 'manager', 'coldFormer', 'coldLinked'];
    expect(deriveHistoricMarks(w)).toBe(marked.length);
    for (const id of marked) expect(w.people![id]!.historic, id).toBe(true);
    expect(w.people!.stranger!.historic).toBeUndefined();
    expect(w.people!.coldStranger).toBeUndefined();
    expect(personOf(w, 'coldStranger')!.historic).toBeUndefined();
    expect(w.people!.noPerson).toBeUndefined();
    // Once derived, nothing is left to mark.
    expect(deriveHistoricMarks(w)).toBe(0);
  });
});
