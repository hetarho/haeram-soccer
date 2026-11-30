import { expect, it } from 'vitest';
import { emptyPlayerDetail, emptyTeamDetail, M } from '../../contracts/src/detail';
import { MATCH_MODEL_REVISION } from '../../contracts/src/match-model';
import type { MatchPlayback, MatchRecord, Player, World } from '../../contracts/src/types';
import { playerTotals, settleNpcSeason } from './npc-stats';
import { zeroMetrics } from './primitives';

/** Isolated synthetic settled inputs for the reducer, including a player who moves clubs. */
const player = { id: 'defender', name: 'Defender', position: 'CB' } as Player;
const league = { kind: 'league', groupKey: 'division' } as const;
const cup = { kind: 'cup', groupKey: 'cup' } as const;

function fixture(
  id: string,
  club: string,
  scope: Pick<MatchRecord, 'kind' | 'groupKey'>,
  minutes: number,
  scoreTenths?: number,
): MatchPlayback {
  const metrics = zeroMetrics();
  metrics[M.minutes] = minutes;
  const record: MatchRecord = {
    ...scope,
    id,
    year: 2024,
    round: 1,
    home: club,
    away: 'opponent',
    country: 'ENG',
    score: { home: 0, away: 0 },
    metrics: [zeroMetrics(), zeroMetrics()],
    detail: [emptyTeamDetail(), emptyTeamDetail()],
    model: MATCH_MODEL_REVISION,
    highlights: [],
    incidents: [],
    tactics: ['balanced', 'balanced'],
    lineCounts: [1, 0],
    added: [1, 2],
    xg: [0, 0],
    players: [
      {
        id: player.id,
        metrics,
        detail: emptyPlayerDetail(),
        ...(scoreTenths !== undefined && { rating: [scoreTenths, 0] }),
      },
    ],
  };
  return { record, squads: [[player], []], frames: [] };
}

it('accumulates covered minutes once per line and keeps club and competition samples separate', () => {
  const w: Pick<World, 'npcSeason'> = {
    npcSeason: {
      year: 2024,
      model: MATCH_MODEL_REVISION,
      trackedFrom: { year: 2024, day: 1, round: 1 },
      competitions: [],
    },
  };
  settleNpcSeason(w, fixture('older', 'first-club', league, 90));
  const first = w.npcSeason!.competitions[0]!.players[0]!;
  expect(playerTotals(first).rating).toBeUndefined();
  settleNpcSeason(w, fixture('rated', 'first-club', league, 70, 76));
  settleNpcSeason(w, fixture('moved', 'second-club', league, 32, 70));
  settleNpcSeason(w, fixture('cup', 'second-club', cup, 90, 82));
  expect(
    first.clubs.map((part) => [part.club, part.appearances, part.metrics[M.minutes], part.rating]),
  ).toEqual([
    ['first-club', 2, 160, [76 * 70, 70]],
    ['second-club', 1, 32, [70 * 32, 32]],
  ]);
  expect(playerTotals(first).rating).toEqual([76 * 70 + 70 * 32, 102]);
  expect(w.npcSeason!.competitions[1]!.players[0]!.clubs[0]!.rating).toEqual([82 * 90, 90]);
  expect(first.clubs[0]!.rating).toEqual([76 * 70, 70]);
});
