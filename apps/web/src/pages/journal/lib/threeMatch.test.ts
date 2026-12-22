import { expect, it } from 'vitest';
import type { Fixture } from '../../../../../../packages/contracts/src/types';
import { facts, result } from '../../../../../../tests/fixtures/read-facts';
import { ownSeasonFixtures } from '../../../entities/league';
import { challengeProgress, nextThree, type Challenge } from './threeMatch';

function schedule() {
  const w = facts();
  w.europe = [];
  w.tables.own!.deducted = 6;
  w.tables.own!.deductionReason = 'administration';
  const game = (round: number): Fixture => ({
    id: 'week-' + round,
    year: w.year,
    round,
    kind: 'league',
    country: 'ENG',
    groupKey: 'ENG:0:0',
    home: round === 4 ? 'rival' : 'own',
    away: round === 4 ? 'own' : 'rival',
  });
  w.fixtures = [
    game(7),
    { ...game(1), kind: 'europe' },
    game(4),
    { ...game(3), kind: 'cup' },
    { ...game(6), kind: 'playoff' },
    game(2),
  ];
  return w;
}

function pin(w: ReturnType<typeof schedule>, target: Challenge['target'] = 5): Challenge {
  return { year: w.year, target, games: nextThree(w, ownSeasonFixtures(w))! };
}

it('uses the unfiltered calendar, deduplicates real observations and ignores byes, cups and other seasons', () => {
  const w = schedule();
  w.fixtures.push(
    { ...w.fixtures[2]! },
    { ...w.fixtures[2]!, id: 'previous', year: w.year - 1 },
    { ...w.fixtures[2]!, id: 'other', home: 'third', away: 'fourth' },
  );
  const challenge = pin(w);
  expect(challenge.games.map((g) => g.round)).toEqual([2, 4, 7]);
  const first = { ...result(w, 2), id: 'week-2' };
  w.fixtures.push(first);
  w.ownMatches.push(first);
  expect(challengeProgress(w, ownSeasonFixtures(w), challenge)).toMatchObject({
    earned: 3,
    needed: 2,
    available: 6,
    done: false,
  });
  expect(nextThree(w, ownSeasonFixtures(w))).toBeUndefined();
});

it.each([3, 5, 7] as const)(
  'scores all 27 paths to at least %i points, at every prefix',
  (target) => {
    const w = schedule();
    const challenge = pin(w, target);
    const paths = [0, 1, 3].flatMap((a) =>
      [0, 1, 3].flatMap((b) => [0, 1, 3].map((c) => [a, b, c])),
    );
    expect(paths).toHaveLength(27);
    for (const path of paths) {
      for (let count = 0; count <= 3; count++) {
        const fixtures = w.fixtures.map((f) => {
          const i = challenge.games.findIndex((g) => g.id === f.id);
          if (i < 0 || i >= count) return Object.freeze(f);
          const own = path[i] === 3 ? 2 : 0,
            other = path[i] === 0 ? 1 : 0;
          const score = Object.freeze(
            f.home === w.playerClub ? { home: own, away: other } : { home: other, away: own },
          );
          return Object.freeze({ ...f, score });
        });
        const updated = { ...w, fixtures };
        Object.freeze(fixtures);
        const progress = challengeProgress(
          updated,
          Object.freeze(ownSeasonFixtures(updated)),
          challenge,
        );
        const earned = path.slice(0, count).reduce((a, b) => a + b, 0);
        expect(progress).toMatchObject({
          earned,
          needed: Math.max(0, target - earned),
          available: (3 - count) * 3,
          done: count === 3,
        });
        expect(progress!.rows.filter((row) => row.result)).toHaveLength(count);
        if (count === 3) {
          expect(progress!.outcome).toBe(
            earned >= target ? 'league.challenge.won' : 'league.challenge.failed',
          );
        } else if (earned >= target) {
          expect(progress!.outcome).toBe('league.challenge.secured');
        } else if (earned + 3 * (3 - count) < target) {
          expect(progress!.outcome).toBe('league.challenge.out');
        } else {
          expect(progress!.outcome ?? '').not.toMatch(/secured|out|won|failed/);
        }
      }
    }
  },
);

it('rejects missing, substituted, out-of-order, malformed and conflicting facts instead of guessing a result', () => {
  const w = schedule();
  const challenge = pin(w);
  const season = ownSeasonFixtures(w);
  const invalid = (fixtures: Fixture[]) =>
    expect(challengeProgress({ ...w, fixtures }, fixtures, challenge)).toBeUndefined();
  const first = season.find((f) => f.id === 'week-2')!;
  invalid(season.filter((f) => f !== first));
  invalid([...season, first]);
  for (const change of [
    { away: 'missing' },
    { round: 5 },
    { kind: 'cup' as const },
    { home: 'rival', away: 'own' },
    { score: { home: -1, away: 0 } },
    { score: { home: 0, away: 0.5 } },
  ])
    invalid(season.map((f) => (f === first ? { ...f, ...change } : f)));
  invalid(season.map((f) => (f.round === 4 ? { ...f, score: { home: 2, away: 0 } } : f)));
  expect(challengeProgress({ ...w, round: 2 }, season, challenge)).toBeUndefined();
  w.fixtures.push({ ...first, score: { home: 0, away: 0 } });
  w.ownMatches.push({ ...result(w, 2, 3), id: first.id });
  expect(challengeProgress(w, ownSeasonFixtures(w), challenge)).toBeUndefined();
});

it('declines conflicting identities before confirmation, even when the notebook deduplicates them', () => {
  const w = schedule();
  w.fixtures.push({ ...w.fixtures[2]!, home: 'own', away: 'rival' });
  expect(nextThree(w, ownSeasonFixtures(w))).toBeUndefined();
});
