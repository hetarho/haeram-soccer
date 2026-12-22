import { afterEach, describe, expect, it, vi } from 'vitest';
import { canonical } from '../../contracts/src/index';
import type { Fixture, MatchPlayback, World } from '../../contracts/src/types';
import { careerWorld } from './career.testkit';
import { tieRule } from './knockout';
import { simulateMatch } from './match';
import type { DecideRule } from './match/rules';
import { otherWorlds, OTHER_WORLDS } from './other-worlds';
import { advanceRound } from './season';

/** How the counts behave inside the engine's own calls: as shipped, never made, or failing. */
const counts = vi.hoisted(() => ({ mode: 'on' as 'on' | 'off' | 'failing' }));
vi.mock('./other-worlds', async (original) => {
  const real = await original<typeof import('./other-worlds')>();
  return {
    ...real,
    otherWorlds: (f: Fixture, settle: (f: Fixture) => MatchPlayback) =>
      counts.mode === 'off'
        ? undefined
        : real.otherWorlds(f, (other) => {
            if (counts.mode === 'failing') throw new Error('no other world');
            return settle(other);
          }),
  };
});
afterEach(() => {
  counts.mode = 'on';
});

const own = (w: World, f: Fixture) => f.home === w.playerClub || f.away === w.playerClub;
const total = (worlds: MatchPlayback['otherWorlds']) => worlds!.reduce((n, s) => n + s.count, 0);
const world = () => careerWorld({ country: 'ENG', club: 'ENG:0:0:0', seed: 'worlds', year: 2024 });

describe('the same match in a hundred other worlds (→MULTI-1/2/3)', () => {
  const w = world();
  const cup = w.cups!.find((c) => c.clubs.includes(w.playerClub))!;
  const league = w.fixtures.find((f) => own(w, f))!;
  // The tie and the continental night put our club in a real fixture's place, whatever the draw.
  const tie = { ...cup.fixtures[0]!, home: w.playerClub };
  const continental = { ...w.europe[0]!.fixtures[0]!, away: w.playerClub };
  const cases: [string, Fixture, DecideRule | undefined][] = [
    ['league match', league, undefined],
    ['cup tie', tie, tieRule(tie, [tie], false)],
    ['European tie', continental, undefined],
  ];
  it.each(cases)('counts a %s without touching the world', (_, f, decide) => {
    const before = canonical(w);
    const watched = simulateMatch(w, f, true, decide);
    const settle = (other: Fixture) => simulateMatch(w, other, false, decide);
    // Under its own name the settlement is the real match, record and line-ups.
    const { material: _material, ...record } = watched.record;
    void _material;
    const same = settle({ ...f });
    expect(same.record).toEqual(record);
    expect(same.otherWorlds).toBeUndefined();
    // Another name changes the draws alone: the same men take the field.
    const other = settle({ ...f, id: `${f.id}:world1` });
    expect(other.squads).toEqual(same.squads);
    expect(other.record.tactics).toEqual(record.tactics);
    expect(other.record.metrics).not.toEqual(record.metrics);
    expect(total(watched.otherWorlds)).toBe(OTHER_WORLDS);
    expect(watched.otherWorlds!.length).toBeGreaterThan(5);
    expect(otherWorlds(f, settle)).toEqual(watched.otherWorlds);
    expect(canonical(w)).toBe(before);
  });
  it('compares ties after 90 minutes, the most common score first', () => {
    const scores = [
      { score: { home: 2, away: 1 }, regulation: { home: 1, away: 1 } },
      { score: { home: 1, away: 1 } },
      { score: { home: 0, away: 2 } },
      { score: { home: 1, away: 0 } },
    ];
    const names: string[] = [];
    const worlds = otherWorlds(league, (f) => {
      names.push(f.id);
      return { record: scores[names.length % 4] } as unknown as MatchPlayback;
    });
    expect(worlds).toEqual([
      { home: 1, away: 1, count: 50 },
      { home: 1, away: 0, count: 25 },
      { home: 0, away: 2, count: 25 },
    ]);
    expect(new Set(names).size).toBe(OTHER_WORLDS);
    expect(names).not.toContain(league.id);
  });
  it('loses only the counts when they fail', () => {
    const { otherWorlds: made, ...match } = simulateMatch(w, league, true);
    expect(made).toBeDefined();
    counts.mode = 'failing';
    const failed = simulateMatch(w, league, true);
    expect(failed).not.toHaveProperty('otherWorlds');
    expect(failed).toEqual(match);
  });
  it('leaves an unwatched match and other clubs without them', () => {
    expect(simulateMatch(w, league, false)).not.toHaveProperty('otherWorlds');
    const others = w.fixtures.find((f) => !own(w, f))!;
    expect(simulateMatch(w, others, true)).not.toHaveProperty('otherWorlds');
  });
});

// The whole watched season is compared in scripted-match.test.ts, on the integration tier.
it('a watched round ends in the identical world with and without them (→MULTI-3)', () => {
  const start = careerWorld({ country: 'ENG', seed: 'worlds-round' });
  const round = (mode: typeof counts.mode) => {
    counts.mode = mode;
    const w = structuredClone(start);
    let watched = 0;
    advanceRound(w, (_, p) => {
      watched++;
      expect(!!p.otherWorlds).toBe(mode === 'on');
    });
    expect(watched).toBeGreaterThan(0);
    return canonical(w);
  };
  const without = round('off');
  expect(round('on')).toBe(without);
  expect(without).not.toContain('otherWorlds');
}, 120_000);
