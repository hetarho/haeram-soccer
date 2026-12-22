import { matchGoalHighlights } from '../../contracts/src/match-goals';
import type { Fixture, LiveRound, MatchPlayback, World } from '../../contracts/src/types';
import { groupKey, leagueGroups } from './league-fixtures';

export function liveRound(
  w: Pick<World, 'clubs' | 'playerClub' | 'tables'>,
  fixtures: readonly Fixture[],
  results: readonly Pick<MatchPlayback, 'record'>[],
  ownIndex: number,
): LiveRound | undefined {
  const own = w.clubs.find((club) => club.id === w.playerClub);
  const fixture = fixtures[ownIndex];
  if (!own || fixture?.kind !== 'league') return;
  const members = leagueGroups(w.clubs).get(groupKey(own)) ?? [];
  const ids = new Set(members.map(({ id }) => id));
  if (!ids.has(fixture.home) || !ids.has(fixture.away)) return;

  const matches = fixtures.flatMap((f, i) => {
    if (i === ownIndex || f.kind !== 'league' || !ids.has(f.home) || !ids.has(f.away)) return [];
    // Aggregate goal highlights use the scoring side and the regulation minute.
    const goals = matchGoalHighlights(results[i]!.record).map(({ minute, side }) => ({
      minute,
      side,
    }));
    return [{ home: f.home, away: f.away, goals }];
  });
  return { rows: Object.fromEntries(members.map(({ id }) => [id, { ...w.tables[id]! }])), matches };
}
