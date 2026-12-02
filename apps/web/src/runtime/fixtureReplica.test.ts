import { describe, expect, it } from 'vitest';
import { makePlayer, rating, squad, startingSquad } from '../../../../packages/engine/src/world';
import { worldMarketFixture } from '../../../../packages/engine/src/world-market.testkit';
import { foundSquads } from '../../../../packages/engine/src/persisted-squads';
import { settleNpcGrowth } from '../../../../packages/engine/src/npc-careers';
import type { Club, PersonCareer } from '../../../../packages/contracts/src/types';
import {
  fixtureRosterKey,
  readCopy,
  type FixtureReadCopy,
} from '../../../../packages/engine/src/fixture-copy';
import {
  FIXTURE_HELPER_PROTOCOL,
  FixtureReplicaReader,
  FixtureReplicaWriter,
  type HelperJob,
} from './fixtureReplica';

const club = (id: string) => ({ id, country: 'ENG', tier: 1, strength: 50, cohesion: 40 }) as Club;
const person = (id: string) =>
  ({
    id,
    name: id,
    born: 1950,
    position: 'CM',
    professionalism: 'steady',
    qualities: {},
    origin: { club: 'a', slot: 0 },
    playing: 'active',
    club: 'a',
    ownCareer: [0],
  }) as unknown as PersonCareer;
function copy(): FixtureReadCopy {
  return {
    seed: 'replica',
    year: 1975,
    playerClub: 'own',
    clubs: [club('own'), club('a'), club('b')],
    people: { p: person('p'), q: person('q') },
    calendar: { day: 1 },
  };
}
function packet(writer: FixtureReplicaWriter, value: FixtureReadCopy, id: number): HelperJob {
  const encoded = writer.encode(value, id);
  return {
    protocol: FIXTURE_HELPER_PROTOCOL,
    session: 'session',
    id,
    worldRevision: id,
    base: encoded.base,
    ...(encoded.base ? { patch: encoded.patch } : { copy: encoded.snapshot() }),
    jobs: [],
  };
}
const plain = (x: unknown) => JSON.parse(JSON.stringify(x)) as unknown;

describe('ordered fixture replicas', () => {
  it('replicates only changed squads through puts, drops and unchanged rounds', () => {
    const source = copy(),
      writer = new FixtureReplicaWriter(),
      reader = new FixtureReplicaReader();
    source.squads = {
      a: [makePlayer('ENG', source.seed, 'a:stored', source.year, 55, 'CM', 23)],
      b: [makePlayer('ENG', source.seed, 'b:stored', source.year, 40, 'GK', 25)],
    };
    const before = reader.apply(packet(writer, source, 1));
    const unchangedSquad = before.copy.squads!.b;
    expect(before.copy.squads).toEqual(source.squads);
    const key = fixtureRosterKey(source);
    source.squads.a![0]!.attrs.passing++;
    const edited = packet(writer, source, 2);
    const delta = JSON.parse(edited.patch!);
    expect(delta.state).not.toHaveProperty('squads');
    expect(delta.squads.put).toEqual([]);
    expect(delta.attributes.map(([id]: [string]) => id)).toEqual(['a']);
    const after = reader.apply(edited);
    expect(after.rosterChanged).toBe(true);
    expect(fixtureRosterKey(source)).not.toBe(key);
    expect(after.copy.squads).toEqual(source.squads);
    expect(after.copy.squads!.b).toBe(unchangedSquad);
    const unchanged = packet(writer, source, 3);
    expect(JSON.parse(unchanged.patch!).squads).toEqual({ put: [], drop: [] });
    expect(reader.apply(unchanged).rosterChanged).toBe(false);
    delete source.squads.a;
    const removed = packet(writer, source, 4);
    expect(JSON.parse(removed.patch!).squads.drop).toEqual(['a']);
    expect(reader.apply(removed).copy.squads).toEqual({ b: source.squads.b });
    delete source.squads;
    expect(reader.apply(packet(writer, source, 5)).copy.squads).toBeUndefined();
  });
  it('replicates growth as attribute columns while preserving the stored matchday choice', () => {
    const w = worldMarketFixture(),
      writer = new FixtureReplicaWriter(),
      reader = new FixtureReplicaReader();
    w.clubs[2]!.representative = true;
    foundSquads(w);
    const c = w.clubs[1]!;
    w.squads![c.id]!.forEach((p) => {
      p.born = w.year - 18;
      p.potential = 99;
    });
    reader.apply(packet(writer, readCopy(w), 1));
    const ids = squad(w, c).map((p) => p.id),
      xi = startingSquad(w, c).map((p) => p.id);
    w.round = 4;
    settleNpcGrowth(w);
    const update = packet(writer, readCopy(w), 2);
    const patch = JSON.parse(update.patch!);
    expect(patch.squads.put).toEqual([]);
    expect(patch.attributes.map(([id]: [string]) => id)).toEqual([c.id]);
    expect(update.patch).not.toContain('personality');
    expect(update.patch).not.toContain('potential');
    const replicated = reader.apply(update).copy;
    expect(replicated.squads).toEqual(w.squads);
    expect(replicated.clubs.find((club) => club.id === c.id)!.strength).toBe(c.strength);
    expect(squad(w, c).map((p) => p.id)).toEqual(ids);
    expect(startingSquad(w, c).map((p) => p.id)).toEqual(xi);
    const helper = replicated as typeof w;
    const helperClub = helper.clubs.find((club) => club.id === c.id)!;
    expect(squad(helper, helperClub).map((p) => p.id)).toEqual(ids);
    expect(startingSquad(helper, helperClub).map((p) => p.id)).toEqual(xi);
    expect(rating(helper, helperClub)).toBe(rating(w, c));
    const duplicate = packet(writer, readCopy(w), 3);
    expect(JSON.parse(duplicate.patch!).attributes).toEqual([]);
    expect(reader.apply(duplicate).copy.squads).toEqual(w.squads);
  });
  it('requires a snapshot when a helper missed a squad patch', () => {
    const source = copy(),
      writer = new FixtureReplicaWriter(),
      reader = new FixtureReplicaReader();
    source.squads = { a: [makePlayer('ENG', 'replica', 'stored', 1975, 55, 'CM', 23)] };
    reader.apply(packet(writer, source, 1));
    source.squads.a![0]!.fatigue++;
    packet(writer, source, 2);
    expect(() => reader.apply(packet(writer, source, 3))).toThrow('Missing helper base');
    const encoded = writer.encode(source, 4);
    const recovered = reader.apply({
      protocol: FIXTURE_HELPER_PROTOCOL,
      session: 'session',
      id: 4,
      worldRevision: 4,
      base: 0,
      copy: encoded.snapshot(),
      jobs: [],
    });
    expect(recovered.copy.squads).toEqual(source.squads);
  });
  it.each(['unknown', 'width', 'range', 'duplicate'] as const)(
    'rejects a malformed attribute column: %s',
    (kind) => {
      const source = copy(),
        writer = new FixtureReplicaWriter(),
        reader = new FixtureReplicaReader();
      source.squads = {
        a: [makePlayer('ENG', source.seed, 'a:stored', source.year, 55, 'CM', 23)],
      };
      reader.apply(packet(writer, source, 1));
      source.squads.a![0]!.attrs.passing++;
      const update = packet(writer, source, 2);
      const patch = JSON.parse(update.patch!) as {
        attributes: [string, [string, number[], number | null][]][];
      };
      const row = patch.attributes[0]![1][0]!;
      if (kind === 'unknown') row[0] = 'missing';
      if (kind === 'width') row[1].pop();
      if (kind === 'range') row[1][0] = 100;
      if (kind === 'duplicate') patch.attributes[0]![1].push(row);
      update.patch = JSON.stringify(patch);
      expect(() => reader.apply(update)).toThrow();
      expect(reader.revision).toBe(0);
    },
  );
  it('replicates changed and removed fields, preserving clubs but refreshing edited person indexes', () => {
    const source = copy(),
      writer = new FixtureReplicaWriter(),
      reader = new FixtureReplicaReader();
    const first = reader.apply(packet(writer, source, 1)).copy;
    const savedClub = first.clubs[1],
      savedRegistry = first.people;
    source.clubs[1]!.cohesion = 55;
    Reflect.deleteProperty(source.clubs[1]!, 'country');
    source.people!.p!.ownCareer = [1, 2, 3];
    source.calendar = { day: 8 };
    const next = reader.apply(packet(writer, source, 2));
    expect(next.copy).toEqual(plain(source));
    expect(next.copy.clubs[1]).toBe(savedClub);
    expect(next.copy.people).not.toBe(savedRegistry);
    expect(next.rosterChanged).toBe(true); // Removing the generation country invalidates.
    expect(first).not.toBe(source);
  });
  it('does not invalidate generated squads for cohesion, calendar or career-counter edits', () => {
    const source = copy(),
      writer = new FixtureReplicaWriter(),
      reader = new FixtureReplicaReader();
    reader.apply(packet(writer, source, 1));
    const key = fixtureRosterKey(source);
    source.clubs[1]!.cohesion = (source.clubs[1]!.cohesion ?? 0) + 1;
    source.people!.p!.ownCareer = [8, 4, 1];
    source.calendar = { day: 8 };
    const next = reader.apply(packet(writer, source, 2));
    expect(next.copy).toEqual(plain(source));
    expect(next.rosterChanged).toBe(false);
    expect(fixtureRosterKey(source)).toBe(key);
  });
  it('reports a roster change exactly when fixtureRosterKey differs, squad or person alone', () => {
    const source = copy(),
      writer = new FixtureReplicaWriter(),
      reader = new FixtureReplicaReader();
    let id = 1,
      key = fixtureRosterKey(source);
    reader.apply(packet(writer, source, id));
    const step = (edit: () => void, changed: boolean) => {
      edit();
      const next = fixtureRosterKey(source);
      expect(next !== key).toBe(changed);
      expect(reader.apply(packet(writer, source, ++id)).rosterChanged).toBe(changed);
      key = next;
    };
    step(() => undefined, false);
    step(() => (source.squads = {}), true); // Present but empty is not absent.
    step(() => {
      source.squads = {
        a: [makePlayer('ENG', source.seed, 'a:stored', source.year, 55, 'CM', 23)],
        b: [makePlayer('ENG', source.seed, 'b:stored', source.year, 40, 'GK', 25)],
      };
    }, true);
    step(() => undefined, false);
    step(() => (source.squads!.b![0]!.name = 'Squad only'), true);
    step(() => (source.squads!.a![0]!.attrs.pace += 1), true);
    step(() => (source.squads = { b: source.squads!.b!, a: source.squads!.a! }), true);
    step(() => (source.people!.q!.name = 'Person only'), true);
    step(() => {
      source.people!.q!.employment = [
        { role: 'player', club: 'b', from: { year: source.year, day: 300 } },
      ];
    }, true);
    step(() => (source.people = { q: source.people!.q!, p: source.people!.p! }), true);
    step(() => undefined, false);
    step(() => (source.calendar = { day: 9 }), false);
    step(() => (source.freeAgents = [{ id: 'free' }]), true);
    step(() => delete source.squads, true);
    step(() => undefined, false);
  });
  it('keeps the registry when unchanged, and replicates insertion, deletion and original ordering', () => {
    const source = copy(),
      writer = new FixtureReplicaWriter(),
      reader = new FixtureReplicaReader();
    const first = reader.apply(packet(writer, source, 1)).copy;
    expect(reader.apply(packet(writer, source, 2)).copy.people).toBe(first.people);
    source.clubs = [source.clubs[2]!, club('new'), source.clubs[0]!];
    source.people = { q: source.people!.q!, new: person('new') };
    const next = reader.apply(packet(writer, source, 3));
    expect(next.copy).toEqual(plain(source));
    expect(next.copy.clubs.map((c) => c.id)).toEqual(['b', 'new', 'own']);
    expect(Object.keys(next.copy.people!)).toEqual(['q', 'new']);
    source.people = { new: source.people.new!, q: source.people.q! };
    expect(Object.keys(reader.apply(packet(writer, source, 4)).copy.people!)).toEqual(['new', 'q']);
    delete source.people;
    delete source.calendar;
    expect(reader.apply(packet(writer, source, 5)).copy).toEqual(plain(source));
  });
  it('replicates prototype-like IDs as data without changing object prototypes', () => {
    const source = copy(),
      writer = new FixtureReplicaWriter(),
      reader = new FixtureReplicaReader();
    reader.apply(packet(writer, source, 1));
    source.people = Object.fromEntries([['__proto__', person('__proto__')]]);
    const remote = reader.apply(packet(writer, source, 2)).copy;
    expect(Object.hasOwn(remote.people!, '__proto__')).toBe(true);
    expect(Object.getPrototypeOf(remote.people)).toBe(Object.prototype);
  });
  it('uses a full new snapshot across years, seeds, model identities and writer resets', () => {
    const source = copy(),
      writer = new FixtureReplicaWriter(),
      reader = new FixtureReplicaReader();
    let previous = reader.apply(packet(writer, source, 1)).copy;
    for (const [i, update] of [
      () => source.year++,
      () => (source.seed += 'next'),
      () => (source.playerClub = 'another'),
    ].entries()) {
      update();
      const job = packet(writer, source, i + 2);
      expect(job.base).toBe(0);
      expect(job.copy).toBeDefined();
      const remote = reader.apply(job).copy;
      expect(remote).not.toBe(previous);
      previous = remote;
    }
    writer.reset();
    expect(packet(writer, source, 5).copy).toBeDefined();
  });
  it.each(['strength', 'tier', 'country'] as const)(
    'invalidates when a club generation input %s changes',
    (key) => {
      const source = copy(),
        writer = new FixtureReplicaWriter(),
        reader = new FixtureReplicaReader();
      reader.apply(packet(writer, source, 1));
      Reflect.set(source.clubs[1]!, key, key === 'country' ? 'BEL' : 90);
      expect(reader.apply(packet(writer, source, 2)).rosterChanged).toBe(true);
    },
  );
  it.each([
    'name',
    'born',
    'position',
    'professionalism',
    'qualities',
    'origin',
    'playing',
    'club',
  ] as const)('invalidates changed retained-player input %s', (key) => {
    const source = copy(),
      writer = new FixtureReplicaWriter(),
      reader = new FixtureReplicaReader();
    reader.apply(packet(writer, source, 1));
    const edits = {
      name: 'Other',
      born: 1951,
      position: 'ST',
      professionalism: 'driven',
      qualities: { adaptability: 2 },
      origin: { club: 'b', slot: 1 },
      playing: 'retired',
      club: 'b',
    };
    Reflect.set(source.people!.p!, key, edits[key]);
    expect(reader.apply(packet(writer, source, 2)).rosterChanged).toBe(true);
  });
  it.each(['protocol', 'base', 'session', 'id'] as const)(
    'rejects a bad %s and drops its replica',
    (key) => {
      const source = copy(),
        writer = new FixtureReplicaWriter(),
        reader = new FixtureReplicaReader();
      reader.apply(packet(writer, source, 1));
      const next = packet(writer, source, 2);
      Reflect.set(next, key, key === 'session' ? 'wrong' : key === 'id' ? 1 : -1);
      expect(() => reader.apply(next)).toThrow();
      expect(reader.revision).toBe(0);
      writer.reset();
      expect(reader.apply(packet(writer, source, 3)).copy).toEqual(plain(source));
    },
  );
  it('rejects invalid ordering and malformed state before any fixture result can be returned', () => {
    const source = copy(),
      writer = new FixtureReplicaWriter(),
      reader = new FixtureReplicaReader();
    reader.apply(packet(writer, source, 1));
    const next = packet(writer, source, 2),
      patch = JSON.parse(next.patch!) as { clubs: { order: string[] } };
    patch.clubs.order = ['missing'];
    next.patch = JSON.stringify(patch);
    expect(() => reader.apply(next)).toThrow('order');
    writer.reset();
    const reset = packet(writer, source, 3);
    reset.copy = '{}';
    expect(() => reader.apply(reset)).toThrow('state');
  });
});
