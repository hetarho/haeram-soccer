import type {
  Fixture,
  Score,
  TableRow,
  World,
} from '../../../../../../packages/contracts/src/types';
import { leaguePoints } from '../../../../../../packages/engine/src/league-fixtures';
import {
  finalZones,
  leagueRules,
  orderIds,
  RESULT_POINTS,
  type Zone,
} from '../../../entities/league';

export type Assumptions = ReadonlyMap<string, Score>;

export interface Place {
  rank?: number;
  points: number;
  zone?: Zone;
}

/** Next in the division's calendar, regardless of which results the owner is browsing. */
export function nextScenario(w: World, ids: string[], fixtures: Fixture[], rounds: number[]) {
  if (!ids.includes(w.playerClub) || ids.some((id) => !w.tables?.[id])) return;
  const pending = new Set(fixtures.filter((f) => !f.score).map((f) => f.round));
  const round = rounds.find((r) => pending.has(r));
  if (round === undefined) return;

  const matches = fixtures.filter((f) => f.round === round);
  const clubs = new Set(matches.flatMap((f) => [f.home, f.away]));
  if (
    clubs.size !== matches.length * 2 ||
    new Set(matches.map((f) => f.id)).size !== matches.length ||
    matches.some(
      (f) =>
        f.kind !== 'league' || f.year !== w.year || !ids.includes(f.home) || !ids.includes(f.away),
    )
  )
    return;

  const rules = leagueRules(w, ids);
  if (!rules) return;
  const { country, tier, group } = rules.first;
  const ours = (f: Fixture) => f.home === w.playerClub || f.away === w.playerClub;
  return {
    number: rounds.indexOf(round) + 1,
    division: { country, tier, group },
    matches: matches.sort((a, b) => Number(ours(b)) - Number(ours(a))),
    byes: ids.filter((id) => !clubs.has(id)),
  };
}

export type Scenario = NonNullable<ReturnType<typeof nextScenario>>;

/** Add only to private copies. Deductions stay separate, just as in the real table. */
function addResult(row: TableRow, gf: number, ga: number) {
  row.played++;
  row.gf += gf;
  row.ga += ga;
  if (gf > ga) {
    row.won++;
    row.points += RESULT_POINTS.win;
  } else if (gf === ga) {
    row.drawn++;
    row.points += RESULT_POINTS.draw;
  } else {
    row.lost++;
    row.points += RESULT_POINTS.loss;
  }
}

export function projectRound(
  ids: string[],
  tables: World['tables'],
  scenario: Scenario,
  scores: Assumptions,
) {
  const { country, tier } = scenario.division;
  const { zones } = finalZones(country, tier, ids.length);
  function places(rows: World['tables']): Record<string, Place> {
    return Object.fromEntries(
      orderIds(ids, rows).map((id, i) => {
        const row = rows[id];
        return [
          id,
          {
            rank: row.played ? i + 1 : undefined,
            points: leaguePoints(row),
            zone: row.played ? zones[i] : undefined,
          },
        ];
      }),
    );
  }

  const current = places(tables);
  const projected = Object.fromEntries(ids.map((id) => [id, { ...tables[id] }]));
  for (const match of scenario.matches) {
    const score = scores.get(match.id);
    if (match.score || !score) continue;
    addResult(projected[match.home], score.home, score.away);
    addResult(projected[match.away], score.away, score.home);
  }
  return { current, projected: places(projected) };
}
