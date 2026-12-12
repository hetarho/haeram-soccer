import { describe, expect, it } from 'vitest';
import type { Club } from '../../contracts/src/types';
import {
  buildSeasonFixtures,
  fixturesFor,
  forEachRoundRobinPair,
  leagueGroups,
} from './league-fixtures';

const club = (id: string, tier = 0, group = 0): Club => ({
  id,
  name: id,
  short: id,
  country: 'ENG',
  tier,
  group,
  strength: 60,
  reputation: 50,
  fans: 500,
  color: '#000000',
});

describe('professional league grouping', () => {
  it('retains group and club order while fixtures use the sorted ring and odd-team byes', () => {
    const lower = [club('z', 1), club('a', 1), club('m', 1)];
    const top = [club('euro:home'), club('b')];
    const clubs = [
      { ...club('guest'), representative: true },
      lower[0],
      top[0],
      lower[1],
      top[1],
      lower[2],
    ];
    const before = structuredClone(clubs);
    const groups = leagueGroups(clubs);
    expect([...groups]).toEqual([
      ['ENG:1:0', lower],
      ['ENG:0:0', top],
    ]);
    expect(groups.get('ENG:1:0')![0]).toBe(lower[0]);
    expect(buildSeasonFixtures({ clubs, year: 1950 })).toEqual([
      ...fixturesFor(lower, 1950),
      ...fixturesFor(top, 1950),
    ]);
    expect(clubs).toEqual(before);
  });

  it('applies additional eligibility before creating a group and recomputes membership after a move', () => {
    const promoted = club('promoted', 1);
    const top = club('top');
    const clubs = [promoted, top, club('euro:guest', 0, 1)];
    const old = leagueGroups(clubs, (c) => !c.id.startsWith('euro:'));
    expect([...old.keys()]).toEqual(['ENG:1:0', 'ENG:0:0']);
    promoted.tier = 0;
    expect(leagueGroups(clubs).get('ENG:0:0')).toEqual([promoted, top]);
    expect(old.get('ENG:0:0')).toEqual([top]);
    expect(old.get('ENG:1:0')).toEqual([promoted]);
    expect(buildSeasonFixtures({ clubs: [], year: 1951 })).toEqual([]);
  });
});

describe('circle schedules', () => {
  it('uses the supplied participants in order for a single leg', () => {
    const ids = Object.freeze([4, 0, 7, 1]);
    const pairs: number[][] = [];
    forEachRoundRobinPair(ids, false, (home, away, round) => pairs.push([home, away, round]));
    expect(pairs).toEqual([
      [4, 1, 0],
      [0, 7, 0],
      [7, 4, 1],
      [0, 1, 1],
      [4, 0, 2],
      [7, 1, 2],
    ]);
  });

  it('preserves bye slots in fixture IDs and reverses venues on the return leg', () => {
    const fixtures = fixturesFor([club('z'), club('a'), club('m')], 1950);
    expect(fixtures.map(({ id, round, home, away }) => [id, round, home, away])).toEqual([
      ['1950:ENG:0:0:0:1', 1, 'm', 'z'],
      ['1950:ENG:0:0:1:0', 8, 'z', 'a'],
      ['1950:ENG:0:0:2:0', 16, 'a', 'm'],
      ['1950:ENG:0:0:3:1', 24, 'z', 'm'],
      ['1950:ENG:0:0:4:0', 31, 'a', 'z'],
      ['1950:ENG:0:0:5:0', 39, 'm', 'a'],
    ]);
  });
});
