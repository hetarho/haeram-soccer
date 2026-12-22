import { expect, it } from 'vitest';
import { emptyTable, ranked } from '../../../../../../packages/engine/src/league-fixtures';
import type { LiveRound } from '../../../../../../packages/contracts/src/types';
import { latestLeagueCall, leagueRoundRecap, liveTable, presentedGoals } from './liveTable';

it('projects only reached goals and matches the settled deduction and tie breakers', () => {
  const round: LiveRound = {
    rows: {
      d: { ...emptyTable(), points: 4, gf: 1 },
      c: { ...emptyTable(), points: 4, gf: 1 },
      b: { ...emptyTable(), points: 4, gf: 1, ga: 1 },
      a: { ...emptyTable(), points: 5, deducted: 1, gf: 2 },
    },
    matches: [{ home: 'd', away: 'c', goals: [{ minute: 20, side: 0 }] }],
  };
  const own = { home: 'a', away: 'b' };
  const nil = { home: 0, away: 0 };
  const result = { home: 1, away: 0 };
  const order = (minute: number, score = nil) =>
    liveTable(round, own, score, minute).rows.map(({ id }) => id);
  expect(order(0)).toEqual(['a', 'c', 'd', 'b']);
  expect(order(19)).toEqual(order(0));
  expect(order(20)).toEqual(['d', 'a', 'b', 'c']);
  expect(order(19)).toEqual(order(0));

  const goals = [{ minute: 20, side: 0 }] as const;
  expect(presentedGoals([...goals], nil)).toEqual([]);
  const zones = { code: 'ENG', tier: 0, group: 0 };
  expect(latestLeagueCall(round, own, 'a', zones, [], 19)).toBeUndefined();
  expect(latestLeagueCall(round, own, 'a', zones, [], 20)).toMatchObject({
    rank: 2,
    change: -1,
    strong: true,
    matches: [{ scorers: ['d'] }],
  });
  const tables = {
    a: { ...round.rows.a!, points: 8, gf: 3 },
    b: { ...round.rows.b!, ga: 2 },
    c: { ...round.rows.c!, ga: 1 },
    d: { ...round.rows.d!, points: 7, gf: 2 },
  };
  expect(order(90, result)).toEqual(
    ranked(
      { tables },
      Object.keys(tables).map((id) => ({ id })),
    ).map(({ id }) => id),
  );
  expect(leagueRoundRecap(round, own, 'a', [...goals], 90)).toMatchObject({
    best: 1,
    duration: 90,
    final: 1,
  });
});

it('does not call an elsewhere goal that leaves our nearby positions unchanged', () => {
  const round: LiveRound = {
    rows: {
      a: { ...emptyTable(), points: 10 },
      b: { ...emptyTable(), points: 8 },
      c: emptyTable(),
      d: emptyTable(),
    },
    matches: [{ home: 'd', away: 'c', goals: [{ minute: 20, side: 0 }] }],
  };
  const own = { home: 'a', away: 'b' };
  expect(liveTable(round, own, { home: 0, away: 0 }, 20).rows.map(({ id }) => id)).toEqual([
    'a',
    'b',
    'd',
    'c',
  ]);
  expect(
    latestLeagueCall(round, own, 'a', { code: 'ENG', tier: 0, group: 0 }, [], 20),
  ).toBeUndefined();
});

it('groups moving goals in the same minute into one call', () => {
  const round: LiveRound = {
    rows: {
      a: { ...emptyTable(), points: 4 },
      b: emptyTable(),
      c: { ...emptyTable(), points: 3 },
      d: emptyTable(),
      e: { ...emptyTable(), points: 3 },
      f: emptyTable(),
    },
    matches: [
      { home: 'c', away: 'd', goals: [{ minute: 20, side: 0 }] },
      {
        home: 'e',
        away: 'f',
        goals: [
          { minute: 20, side: 0 },
          { minute: 20, side: 0 },
        ],
      },
    ],
  };
  const own = { home: 'a', away: 'b' };
  expect(
    latestLeagueCall(round, own, 'a', { code: 'ENG', tier: 0, group: 0 }, [], 20),
  ).toMatchObject({
    minute: 20,
    rank: 3,
    change: -2,
    matches: [
      { scorers: ['c'], score: { home: 1, away: 0 } },
      { scorers: ['e'], score: { home: 2, away: 0 } },
    ],
  });
});
