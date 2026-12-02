import { expect, it } from 'vitest';
import { emptyPlayerDetail, emptyTeamDetail, M } from './detail';
import { MATCH_MODEL_REVISION } from './match-model';
import { matchRecordSchema, npcSeasonSchema, seasonArchiveSchema, zodParse } from './schema';
import type { BallonDorPlace, MatchRecord } from './types';

const metrics = (minutes = 0, tackles = 0) => {
  const row = Array<number>(12).fill(0);
  row[M.minutes] = minutes;
  row[M.tackles] = tackles;
  return row;
};

const record: MatchRecord = {
  id: 'fixture',
  kind: 'league',
  groupKey: 'top',
  year: 2024,
  round: 1,
  country: 'ENG',
  home: 'home',
  away: 'away',
  score: { home: 0, away: 0 },
  metrics: [metrics(90), metrics(90)],
  tactics: ['balanced', 'balanced'],
  highlights: [],
  xg: [0, 0],
  detail: [emptyTeamDetail(), emptyTeamDetail()],
  incidents: [],
  lineCounts: [1, 1],
  added: [2, 3],
  model: MATCH_MODEL_REVISION,
  players: [
    { id: 'defender', metrics: metrics(90, 4), detail: emptyPlayerDetail(), rating: [75, 2] },
    { id: 'visitor', metrics: metrics(78), detail: emptyPlayerDetail(), rating: [64, 0] },
  ],
};

it('preserves settled match ratings and the absence of ratings on old records', () => {
  expect(zodParse(matchRecordSchema, record)).toEqual(record);
  const earlier = structuredClone(record);
  for (const line of earlier.players) delete line.rating;
  expect(zodParse(matchRecordSchema, earlier)).toEqual(earlier);

  const partial = structuredClone(record);
  delete partial.players[0]!.rating;
  expect(matchRecordSchema.safeParse(partial).success).toBe(false);
  expect(matchRecordSchema.safeParse({ ...record, model: undefined }).success).toBe(false);
  const [home, away] = record.players;
  for (const invalid of [
    { ...home, rating: [101, 2] },
    { ...home, rating: [75, 5] },
    { ...home, metrics: metrics(0, 4) },
    { ...home, metrics: metrics(91, 4) },
  ])
    expect(matchRecordSchema.safeParse({ ...record, players: [invalid, away] }).success).toBe(
      false,
    );
});

it('validates the covered minutes and weighted sums in actual season contributions', () => {
  const contribution = {
    club: 'home',
    appearances: 1,
    starts: 1,
    metrics: metrics(90, 4),
    detail: emptyPlayerDetail(),
  };
  const season = (part: typeof contribution & { rating?: number[] }) => ({
    year: 2024,
    trackedFrom: { year: 2024, day: 1, round: 1 },
    model: MATCH_MODEL_REVISION,
    competitions: [
      {
        kind: 'league',
        groupKey: 'top',
        clubs: [],
        players: [{ id: 'defender', name: 'Defender', position: 'CB', clubs: [part] }],
      },
    ],
  });
  expect(zodParse(npcSeasonSchema, season(contribution))).toEqual(season(contribution));
  const rated = season({ ...contribution, rating: [75 * 78, 78] });
  expect(zodParse(npcSeasonSchema, rated)).toEqual(rated);
  for (const rating of [
    [9001, 90],
    [899, 90],
    [7500, 100],
    [75, 0],
    [1.5, 1],
  ])
    expect(npcSeasonSchema.safeParse(season({ ...contribution, rating })).success).toBe(false);
});

it('preserves archived award evidence and rejects mixed scoring modes or impossible samples', () => {
  const award: BallonDorPlace = {
    id: 'defender',
    name: 'Defender',
    club: 'home',
    position: 'CB',
    goals: 0,
    assists: 0,
    appearances: 30,
    points: 312,
    honours: ['league'],
  };
  const season = (...ballonDor: BallonDorPlace[]) => ({
    year: 2024,
    tier: 0,
    group: 0,
    rank: 1,
    points: 3,
    played: 1,
    won: 1,
    drawn: 0,
    lost: 0,
    gf: 1,
    ga: 0,
    cash: '0',
    currency: 'GBP',
    income: '0',
    expense: '0',
    fans: 1,
    rating: 50,
    manager: 'Manager',
    metrics: metrics(),
    standings: [],
    champions: [],
    europe: [],
    ballonDor,
  });
  const rating = { averageTenths: 76, ratedMinutes: 2700, points: 192 };
  const rated = { ...award, rating };
  expect(zodParse(seasonArchiveSchema, season(rated))).toEqual(season(rated));
  expect(zodParse(seasonArchiveSchema, season(award))).toEqual(season(award));
  expect(seasonArchiveSchema.safeParse(season(rated, { ...award, id: 'visitor' })).success).toBe(
    false,
  );
  // Ten distinct places since the top-ten ranking; a season archived with three stays valid.
  const ranking = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ ...award, id: `place-${i}` }));
  expect(seasonArchiveSchema.safeParse(season(...ranking(10))).success).toBe(true);
  expect(seasonArchiveSchema.safeParse(season(...ranking(3))).success).toBe(true);
  expect(seasonArchiveSchema.safeParse(season(...ranking(11))).success).toBe(false);
  expect(
    seasonArchiveSchema.safeParse(season(...ranking(9), { ...award, id: 'place-0' })).success,
  ).toBe(false);
  for (const invalid of [
    { ...rating, ratedMinutes: 3700 },
    { ...rating, points: 313 },
  ])
    expect(seasonArchiveSchema.safeParse(season({ ...award, rating: invalid })).success).toBe(
      false,
    );
});
