import type { SourceMessageId } from '../../../../../../packages/contracts/src/messages';
import type { Fixture, World } from '../../../../../../packages/contracts/src/types';
import { RESULT_POINTS, resultFor } from '../../../entities/league';

export const GAMES = 3;
export const TARGETS = [3, 5, 7] as const;
type Game = Pick<Fixture, 'id' | 'round' | 'home' | 'away'>;
export interface ChallengeRow {
  game: Game;
  result?: ReturnType<typeof resultFor>;
}
export interface Challenge {
  year: number;
  games: Game[];
  target: (typeof TARGETS)[number];
}

type Schedule = Pick<
  World,
  'year' | 'round' | 'playerClub' | 'fixtures' | 'europe' | 'cups' | 'ownMatches' | 'clubs'
>;

function sameGame(a: Game, b: Fixture) {
  return a.id === b.id && a.home === b.home && a.away === b.away && a.round === b.round;
}

/** The notebook supplies ownSeasonFixtures in calendar order, before applying its display filters. */
export function nextThree(w: Schedule, season: readonly Fixture[]) {
  const games = season.filter((f) => f.kind === 'league' && !f.score).slice(0, GAMES);
  if (!validGames(w, games)) return;
  return games.map(({ id, home, away, round }) => ({ id, home, away, round }));
}

function validGames(w: Schedule, games: Fixture[]) {
  if (games.length !== GAMES) return false;
  const byId = new Map(games.map((f) => [f.id, f]));
  if (byId.size !== GAMES) return false;
  const valid = games.every((f, i) => {
    const opponent = f.home === w.playerClub ? f.away : f.home;
    return (
      f.kind === 'league' &&
      f.year === w.year &&
      !!f.id &&
      (f.home === w.playerClub || f.away === w.playerClub) &&
      opponent !== w.playerClub &&
      w.clubs.some((c) => c.id === opponent) &&
      Number.isSafeInteger(f.round) &&
      f.round > (games[i - 1]?.round ?? 0) &&
      (f.score
        ? [f.score.home, f.score.away].every((n) => Number.isSafeInteger(n) && n >= 0)
        : f.round > w.round)
    );
  });
  if (!valid) return false;

  // The schedule and the recent record normally agree. A second source may fill in a
  // missing score, but must never silently override a different score or opponent.
  for (const source of [
    w.fixtures,
    w.ownMatches,
    ...w.europe.map((t) => t.fixtures),
    ...(w.cups || []).map((c) => c.fixtures),
  ]) {
    for (const f of source) {
      const game = byId.get(f.id);
      if (
        game &&
        f.year === w.year &&
        (!sameGame(game, f) ||
          f.kind !== 'league' ||
          (f.score && (game.score?.home !== f.score.home || game.score?.away !== f.score.away)))
      )
        return false;
    }
  }
  return true;
}

function verdict(needed: number, available: number): SourceMessageId | undefined {
  if (!available) return needed ? 'league.challenge.failed' : 'league.challenge.won';
  if (!needed) return 'league.challenge.secured';
  if (needed > available) return 'league.challenge.out';
  if (needed > available - RESULT_POINTS.win + RESULT_POINTS.draw)
    return 'league.challenge.mustWin';
  if (available === RESULT_POINTS.win && needed === RESULT_POINTS.draw)
    return 'league.challenge.draw';
}

/** Follow only the confirmed identities. Missing or contradictory results never score a point. */
export function challengeProgress(w: Schedule, season: readonly Fixture[], challenge: Challenge) {
  const games = season.filter((f) => challenge.games.some((g) => g.id === f.id));
  if (
    challenge.year !== w.year ||
    challenge.games.length !== GAMES ||
    !validGames(w, games) ||
    games.some(
      (f, i) => !sameGame(challenge.games[i]!, f) || (i > 0 && f.score && !games[i - 1]!.score),
    )
  )
    return;

  let earned = 0,
    available = 0;
  const rows = games.map((f) => {
    const result = resultFor(f, w.playerClub);
    if (!result) {
      available += RESULT_POINTS.win;
      return { game: f };
    }
    earned +=
      result.own > result.other
        ? RESULT_POINTS.win
        : result.own === result.other
          ? RESULT_POINTS.draw
          : RESULT_POINTS.loss;
    return { game: f, result };
  });
  const needed = Math.max(0, challenge.target - earned);
  return {
    rows,
    earned,
    available,
    needed,
    done: available === 0,
    outcome: verdict(needed, available),
  };
}
