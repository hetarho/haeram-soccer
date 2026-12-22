import { leaguePoints } from '../../../../../../packages/engine/src/league-fixtures';
import type { LiveRound, Score } from '../../../../../../packages/contracts/src/types';
import { finalZones, orderIds, RESULT_POINTS, type LeagueChoice } from './league';

type Goals = LiveRound['matches'][number]['goals'];
type FixtureSides = Pick<LiveRound['matches'][number], 'home' | 'away'>;

function scoreAt(goals: Goals, minute: number): Score {
  const score = { home: 0, away: 0 };
  for (const goal of goals) {
    if (goal.minute <= minute) score[goal.side === 0 ? 'home' : 'away']++;
  }
  return score;
}

export function liveTable(
  round: LiveRound,
  own: FixtureSides,
  score: Score,
  minute: number,
  elsewhereMinute = minute,
) {
  const tables = Object.fromEntries(
    Object.entries(round.rows).map(([id, row]) => [id, { ...row }]),
  );
  const matches = round.matches.map(({ home, away, goals }) => ({
    home,
    away,
    score: scoreAt(goals, elsewhereMinute),
  }));
  if (minute > 0) {
    for (const match of [...matches, { ...own, score }]) {
      const { home, away } = match.score;
      const h = tables[match.home]!;
      const a = tables[match.away]!;
      h.gf += home;
      h.ga += away;
      a.gf += away;
      a.ga += home;
      h.points +=
        home > away ? RESULT_POINTS.win : home === away ? RESULT_POINTS.draw : RESULT_POINTS.loss;
      a.points +=
        away > home ? RESULT_POINTS.win : away === home ? RESULT_POINTS.draw : RESULT_POINTS.loss;
    }
  }
  const rows = orderIds(Object.keys(tables), tables).map((id, index) => ({
    id,
    rank: index + 1,
    points: leaguePoints(tables[id]!),
    difference: tables[id]!.gf - tables[id]!.ga,
  }));
  return { rows, matches };
}

export function presentedGoals(goals: Goals, score: Score): Goals {
  const remaining = [score.home, score.away];
  return goals.filter(({ side }) => {
    remaining[side] = remaining[side]! - 1;
    return remaining[side]! >= 0;
  });
}

export function latestLeagueCall(
  round: LiveRound,
  own: FixtureSides,
  id: string,
  league: LeagueChoice,
  goals: Goals,
  minute: number,
) {
  const minutes = [
    ...new Set(round.matches.flatMap((match) => match.goals.map((goal) => goal.minute))),
  ]
    .filter((at) => at <= minute)
    .sort((a, b) => b - a);
  const { zones } = finalZones(league.code, league.tier, Object.keys(round.rows).length);
  for (const at of minutes) {
    const ownScore = scoreAt(goals, at);
    const before = liveTable(round, own, ownScore, at, at - 1);
    const after = liveTable(round, own, ownScore, at);
    const previous = before.rows.findIndex((row) => row.id === id);
    const current = after.rows.findIndex((row) => row.id === id);
    if (
      previous === current &&
      before.rows[current - 1]?.id === after.rows[current - 1]?.id &&
      before.rows[current + 1]?.id === after.rows[current + 1]?.id
    )
      continue;

    const moved = new Set<string>();
    for (const step of [-1, 1]) {
      const earlier = before.rows[previous + step]?.id;
      const later = after.rows[current + step]?.id;
      if (earlier && earlier !== later) moved.add(earlier);
      if (later && earlier !== later) moved.add(later);
    }
    const above = new Set(before.rows.slice(0, previous).map(({ id }) => id));
    for (const { id: club, rank } of after.rows) {
      if (club !== id && above.has(club) !== rank <= current) moved.add(club);
    }
    const matches = after.matches.flatMap((match, i) => {
      if (!moved.has(match.home) && !moved.has(match.away)) return [];
      const scorers = [
        ...new Set(
          round.matches[i]!.goals.filter((goal) => goal.minute === at).map((goal) =>
            goal.side === 0 ? match.home : match.away,
          ),
        ),
      ];
      return scorers.length ? [{ ...match, scorers }] : [];
    });
    if (!matches.length) continue;
    return {
      minute: at,
      rank: current + 1,
      change: previous - current,
      strong: (previous === 0) !== (current === 0) || zones[previous] !== zones[current],
      matches,
    };
  }
}

export function leagueRoundRecap(
  round: LiveRound,
  own: FixtureSides,
  id: string,
  goals: Goals,
  end: number,
) {
  const goalMinutes = new Set(
    [...goals, ...round.matches.flatMap((match) => match.goals)].map(({ minute }) => minute),
  );
  const minutes = [...new Set([0, 1, ...goalMinutes, end])].sort((a, b) => a - b);
  const points = minutes.map((minute, index) => {
    const score = scoreAt(goals, minute);
    const rank = liveTable(round, own, score, minute).rows.findIndex((row) => row.id === id) + 1;
    const prior =
      index === 0
        ? rank
        : liveTable(round, own, scoreAt(goals, minute - 1), minute - 1).rows.findIndex(
            (row) => row.id === id,
          ) + 1;
    return { minute, rank, goal: goalMinutes.has(minute) && prior !== rank };
  });
  const best = Math.min(...points.map(({ rank }) => rank));
  const duration = points.reduce(
    (sum, point, i) =>
      sum + (point.rank === best ? (points[i + 1]?.minute ?? end) - point.minute : 0),
    0,
  );
  return { points, best, duration, final: points.at(-1)!.rank };
}
