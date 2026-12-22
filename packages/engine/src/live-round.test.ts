import { expect, it } from 'vitest';
import { message } from '../../contracts/src/messages';
import type { Club, Fixture, MatchRecord } from '../../contracts/src/types';
import { emptyTable } from './league-fixtures';
import { liveRound } from './live-round';

it('copies only pre-round division rows and ordinary goals from the supplied settled records', () => {
  const clubs = ['a', 'b', 'c', 'd', 'e', 'f'].map(
    (id, index) => ({ id, country: 'ENG', tier: +(index >= 4), group: 0 }) as Club,
  );
  const tables = Object.fromEntries(clubs.map(({ id }) => [id, emptyTable()]));
  tables.a!.deducted = 2;
  const world = { clubs, tables, playerClub: 'a' };
  const fixtures = [
    ['a', 'b'],
    ['c', 'd'],
    ['e', 'f'],
  ].map(([home, away]) => ({ home, away, kind: 'league' }) as Fixture);
  const goal = message('copy.summary.68a6cf8ed8');
  const score = { home: 1, away: 1 };
  const record = {
    score,
    highlights: [
      { minute: 45, side: 1, action: goal },
      { minute: 90, side: 0, action: goal },
      { minute: 90, side: 1, action: 'shoot-out' },
    ],
  } as MatchRecord;
  const results = fixtures.map(() => ({ record }));
  const before = structuredClone({ world, results });
  const capture = liveRound(world, fixtures, results, 0)!;
  expect({ world, results }).toEqual(before);
  expect(Object.keys(capture.rows)).toEqual(['a', 'b', 'c', 'd']);
  expect(capture.matches).toEqual([
    {
      home: 'c',
      away: 'd',
      goals: [
        { minute: 45, side: 1 },
        { minute: 90, side: 0 },
      ],
    },
  ]);
  const goals = capture.matches[0]!.goals;
  expect({
    home: goals.filter(({ side }) => side === 0).length,
    away: goals.filter(({ side }) => side === 1).length,
  }).toEqual(score);
  tables.a!.deducted = 5;
  expect(capture.rows.a!.deducted).toBe(2);
  expect(liveRound(world, [{ ...fixtures[0]!, kind: 'cup' }], results, 0)).toBeUndefined();
});
