import { RESULT_POINTS } from '../../../../../../packages/contracts/src/league-points';
import { message as sourceMessage } from '../../../../../../packages/contracts/src/messages';
import type {
  Club,
  Fixture,
  LeagueDeduction,
  TableRow,
  World,
} from '../../../../../../packages/contracts/src/types';
import { COUNTRIES, country } from '../../../../../../packages/catalogs/src/index';
import {
  archivedLeaguePoints,
  emptyTable,
  leaguePoints,
  ranked,
  groupKey,
} from '../../../../../../packages/engine/src/league-fixtures';
import { currentDay, fixtureDay } from '../../../../../../packages/engine/src/calendar';
import { divisionName } from '../../../presentation/competitionLabels';

export { divisionName };

const emptyRow = emptyTable;

/** League points for a win, a draw and a loss: the settled tables, last results and projections. */
export { RESULT_POINTS };

export interface LeagueRound {
  year: number;
  round: number;
  rows: ({
    id: string;
    rank: number;
    points: number;
    gf: number;
    ga: number;
  } & Partial<LeagueDeduction>)[];
}

export function ownLeagueIds(w: World): string[] {
  const own = w.clubs.find((c) => c.id === w.playerClub)!;
  return w.clubs
    .filter(
      (c) =>
        c.country === own.country &&
        c.tier === own.tier &&
        c.group === own.group &&
        !c.representative,
    )
    .map((c) => c.id);
}

/**
 * The clubs a club shares a league table with this season: its division, or its group.
 * Continental representatives play in none.
 */
export function leagueOf(w: World, club: Club): string[] {
  const own = ownLeagueIds(w);
  if (own.includes(club.id)) return own;
  if (club.representative) return [];
  const key = groupKey(club);
  return w.clubs.filter((c) => !c.representative && groupKey(c) === key).map((c) => c.id);
}

/** Countries of the continental representatives, which play no league in the game. */
export const ABROAD: Record<string, string> = {
  AUT: sourceMessage('copy.league.6df8486318'),
  SCO: sourceMessage('copy.league.ee9d0a9a1f'),
  SUI: sourceMessage('copy.league.a21bb067ea'),
  TUR: sourceMessage('copy.league.484b67c319'),
  GRE: sourceMessage('copy.league.88c4d93a9c'),
  POL: sourceMessage('copy.league.dcbd9c5557'),
  CZE: sourceMessage('copy.league.de05b8e0e1'),
  DEN: sourceMessage('copy.league.eceae288b7'),
  SWE: sourceMessage('copy.league.7b69090275'),
  NOR: sourceMessage('copy.league.1e05c42412'),
  ROU: sourceMessage('copy.league.fe52b67b69'),
  CRO: sourceMessage('copy.league.395ed16713'),
  SRB: sourceMessage('copy.league.1bdaec188a'),
  UKR: sourceMessage('copy.league.1279cbcff3'),
  FIN: sourceMessage('copy.league.521d640470'),
  HUN: sourceMessage('copy.league.8fa1f45c31'),
};
/**
 * Where a club plays as a fan would say it: "2부" at home, "독일 1부" or "이탈리아 3부 B조"
 * abroad and "해외 클럽 · 그리스" for continental representatives.
 */
export function clubDivision(w: World, club: Club) {
  const profile = COUNTRIES.find((c) => c.code === club.country);
  if (!profile || club.id.startsWith('euro:'))
    return sourceMessage('copy.league.45708f77f3', { p0: ABROAD[club.country] ?? club.country });
  const division = divisionName(club.country, club.tier, club.group),
    home = w.clubs.find((c) => c.id === w.playerClub)?.country;
  return club.country === home ? division : `${profile.name} ${division}`;
}

export function orderIds(ids: string[], tables: Record<string, TableRow>): string[] {
  return ranked(
    { tables },
    ids.map((id) => ({ id })),
  ).map((club) => club.id);
}

/** A league of the pyramid: country, division (tier) and regional group. */
export interface LeagueChoice {
  code: string;
  tier: number;
  group: number;
}
/** The own club's league; the league views open on it. */
export function ownLeague(w: World): LeagueChoice {
  const own = w.clubs.find((c) => c.id === w.playerClub)!;
  return { code: own.country, tier: own.tier, group: own.group };
}
export const sameLeague = (a: LeagueChoice, b: LeagueChoice) =>
  a.code === b.code && a.tier === b.tier && a.group === b.group;
/** The clubs of a league this season; without a choice, the own league. */
export function leagueIds(w: World, league?: LeagueChoice): string[] {
  if (!league || sameLeague(league, ownLeague(w))) return ownLeagueIds(w);
  return w.clubs
    .filter(
      (club) =>
        club.country === league.code &&
        club.tier === league.tier &&
        club.group === league.group &&
        !club.representative,
    )
    .map((club) => club.id);
}
/** A league in the address (`?league=GER.0.0`), for a reload to keep it. */
export function leagueParam(league?: LeagueChoice) {
  return league ? `${league.code}.${league.tier}.${league.group}` : undefined;
}
export function parseLeague(value: string | null): LeagueChoice | undefined {
  const match = value && /^([A-Z]{3})\.(\d+)\.(\d+)$/.exec(value);
  if (!match) return undefined;
  const code = match[1],
    tier = Number(match[2]),
    group = Number(match[3]);
  const division = COUNTRIES.find((entry) => entry.code === code)?.groups[tier];
  return division?.[group] === undefined ? undefined : { code, tier, group };
}

export function leagueFixtures(w: World, ids: string[]): Fixture[] {
  const clubs = new Set(ids);
  return w.fixtures.filter(
    (f) => f.year === w.year && f.kind === 'league' && clubs.has(f.home) && clubs.has(f.away),
  );
}

/** The calendar weeks a league's `fixtures` are played in, in order: its own rounds (→WEB-18). */
export function leagueRounds(fixtures: readonly Fixture[]): number[] {
  return [...new Set(fixtures.map((f) => f.round))].sort((a, b) => a - b);
}
/**
 * Where calendar week `week` falls in a league's `rounds`: a fixture's week gives its round, the
 * last settled week the rounds played. A week the league sits out changes nothing.
 */
export function divisionRound(rounds: readonly number[], week: number): number {
  return rounds.filter((round) => round <= week).length;
}
/** Our division's rounds played this season and its season total (→WEB-18). */
export function ownDivisionRound(w: World): { played: number; total: number } {
  const rounds = leagueRounds(leagueFixtures(w, ownLeagueIds(w)));
  return { played: divisionRound(rounds, w.round), total: rounds.length };
}
/** Our division's progress in percent to one decimal, a day at a time from its first to its last match day. */
export function ownLeagueProgress(w: World): number {
  const days = leagueFixtures(w, ownLeagueIds(w)).map(fixtureDay);
  if (!days.length) return 0;
  const first = Math.min(...days),
    last = Math.max(...days);
  const share = last > first ? (currentDay(w) - first) / (last - first) : +(currentDay(w) >= last);
  return Math.min(100, Math.max(0, Math.round(share * 1000) / 10));
}
/**
 * Only the snapshots after rounds the league played: a week it sat out repeats the previous
 * table, and one before its first round is empty.
 */
function playedRounds<T extends LeagueRound>(timeline: T[]): T[] {
  const same = (a: T, b: T) =>
    a.rows.length === b.rows.length &&
    a.rows.every((row, i) => {
      const other = b.rows[i]!;
      return (
        row.id === other.id &&
        row.points === other.points &&
        row.gf === other.gf &&
        row.ga === other.ga
      );
    });
  return timeline.filter(
    (round, i) =>
      round.rows.some((row) => row.points || row.gf || row.ga) &&
      (i === 0 || !same(round, timeline[i - 1]!)),
  );
}

export function sameMembers(a: string[], b: string[]): boolean {
  const members = new Set(a);
  return members.size === new Set(b).size && b.every((id) => members.has(id));
}

/** A kept round of our league: its ranked rows and the division we played it in. */
export interface ArchivedRound extends LeagueRound {
  tier: number;
  group: number;
}

/** The standings our league kept after each played round of `year`, in round order. */
export function archivedTimeline(w: World, year: number): ArchivedRound[] {
  return playedRounds(
    (w.rankHistory || [])
      .filter(
        (snapshot) =>
          snapshot.year === year &&
          snapshot.round > 0 &&
          snapshot.rows.some(([index]) => w.clubs[index]?.id === w.playerClub),
      )
      .map((snapshot) => ({
        year: snapshot.year,
        round: snapshot.round,
        tier: snapshot.tier,
        group: snapshot.group,
        rows: snapshot.rows.map(([index, points, gf, ga], i) => ({
          id: w.clubs[index].id,
          rank: i + 1,
          points: archivedLeaguePoints(snapshot, w.clubs[index].id, points),
          ...snapshot.leagueDeductions?.[w.clubs[index].id],
          gf,
          ga,
        })),
      }))
      .sort((a, b) => a.round - b.round),
  );
}

/**
 * The seasons a rank history of `ids` can show, newest first: this one, then for our own league
 * every earlier season that kept its rounds.
 */
export function rankHistoryYears(w: World, ids: string[]): number[] {
  const ownLeague = sameMembers(ids, ownLeagueIds(w));
  return [
    w.year,
    ...new Set(
      (w.rankHistory || [])
        .filter(
          (snapshot) =>
            ownLeague &&
            snapshot.year < w.year &&
            snapshot.round > 0 &&
            snapshot.rows.some(([index]) => w.clubs[index]?.id === w.playerClub),
        )
        .map((snapshot) => snapshot.year),
    ),
  ].sort((a, b) => b - a);
}

export function leagueTimeline(
  w: World,
  ids: string[],
  schedule: readonly Fixture[] = leagueFixtures(w, ids),
): LeagueRound[] {
  const savedRounds = archivedTimeline(w, w.year).filter((round) =>
    sameMembers(
      ids,
      round.rows.map((row) => row.id),
    ),
  );

  // Scores are the source of truth for older saves and leagues without saved snapshots.
  const fixtures = schedule
    .filter((f) => f.score)
    .sort((a, b) => a.round - b.round || a.id.localeCompare(b.id));
  const tables = Object.fromEntries(ids.map((id) => [id, emptyRow()]));
  const rounds = [...new Set(fixtures.map((f) => f.round))];
  const reconstructed = rounds.map((round) => {
    for (const f of fixtures.filter((f) => f.round === round)) {
      for (const [id, gf, ga] of [
        [f.home, f.score!.home, f.score!.away],
        [f.away, f.score!.away, f.score!.home],
      ] as [string, number, number][]) {
        const row = tables[id];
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
    }
    // Earlier reconstruction has no dated sanctions; only the terminal table reads current receipts.
    if (round === rounds.at(-1))
      for (const id of ids) {
        const live = w.tables[id];
        if (live?.deducted !== undefined) {
          tables[id].deducted = live.deducted;
          tables[id].deductionReason = live.deductionReason;
        }
      }
    return {
      year: w.year,
      round,
      rows: orderIds(ids, tables).map((id, i) => ({
        id,
        rank: i + 1,
        points: leaguePoints(tables[id]),
        ...(tables[id].deducted !== undefined
          ? { deducted: tables[id].deducted, deductionReason: tables[id].deductionReason }
          : {}),
        gf: tables[id].gf,
        ga: tables[id].ga,
      })),
    };
  });
  // A migrated save can start saving snapshots midseason; retain its earlier scores.
  return playedRounds(
    [
      ...new Map([...reconstructed, ...savedRounds].map((round) => [round.round, round])).values(),
    ].sort((a, b) => a.round - b.round),
  );
}

export function rankChange(timeline: LeagueRound[], id: string): number | undefined {
  if (timeline.length < 2) return undefined;
  const current = timeline.at(-1)?.rows.find((r) => r.id === id)?.rank;
  const previous = timeline.at(-2)?.rows.find((r) => r.id === id)?.rank;
  return current === undefined || previous === undefined ? undefined : previous - current;
}

export function formFor(fixtures: Fixture[], id: string): ('승' | '무' | '패')[] {
  return fixtures
    .filter((f) => f.score && (f.home === id || f.away === id))
    .sort((a, b) => a.round - b.round || a.id.localeCompare(b.id))
    .slice(-5)
    .map((f) => {
      const own = f.home === id ? f.score!.home : f.score!.away;
      const other = f.home === id ? f.score!.away : f.score!.home;
      return own > other
        ? sourceMessage('result.win')
        : own < other
          ? sourceMessage('result.loss')
          : sourceMessage('result.draw');
    });
}

/**
 * Our club's race in its league for the overview: the rank and its change, the points to the
 * automatic-promotion line (or to first place in a division without one) and above the
 * relegation line, the current run of results and the last league match's points.
 */
export function leagueOverviewModel(w: World) {
  const ids = ownLeagueIds(w),
    sorted = orderIds(ids, w.tables),
    table = w.tables[w.playerClub],
    rules = leagueRules(w, ids),
    timeline = leagueTimeline(w, ids),
    fixtures = leagueFixtures(w, ids),
    form = formFor(fixtures, w.playerClub);
  const rank = sorted.indexOf(w.playerClub) + 1;
  const threshold = rules?.automatic || 1,
    inside = rank <= threshold,
    // Inside the line the chaser just below it, outside the last club on it.
    targetId = sorted[inside ? Math.min(threshold, sorted.length - 1) : threshold - 1],
    target = targetId ? w.tables[targetId] : undefined;
  const relegationId = rules?.relegation ? sorted[sorted.length - rules.relegation] : undefined;
  const last = form.at(-1),
    run = last ? [...form].reverse().findIndex((result) => result !== last) : 0;
  const lastMatch = fixtures
    .filter((f) => f.score && (f.home === w.playerClub || f.away === w.playerClub))
    .sort((a, b) => a.round - b.round)
    .at(-1);
  const ownGoals =
    lastMatch && (lastMatch.home === w.playerClub ? lastMatch.score!.home : lastMatch.score!.away);
  const opponentGoals =
    lastMatch && (lastMatch.home === w.playerClub ? lastMatch.score!.away : lastMatch.score!.home);
  return {
    ids,
    sorted,
    table,
    rules,
    timeline,
    form,
    rank,
    change: rankChange(timeline, w.playerClub),
    threshold,
    inside,
    gap: target ? Math.abs(leaguePoints(table) - leaguePoints(target)) : 0,
    cushion: relegationId ? leaguePoints(table) - leaguePoints(w.tables[relegationId]) : undefined,
    /** The latest result and how many matches in a row (of the last five) ended that way. */
    streak: { result: last, length: run < 0 ? form.length : run },
    lastMatch,
    /** The latest result's round of our division. */
    lastRound: lastMatch ? divisionRound(leagueRounds(fixtures), lastMatch.round) : 0,
    ownGoals,
    opponentGoals,
    matchPoints:
      ownGoals === undefined || opponentGoals === undefined
        ? 0
        : ownGoals > opponentGoals
          ? RESULT_POINTS.win
          : ownGoals === opponentGoals
            ? RESULT_POINTS.draw
            : RESULT_POINTS.loss,
    before:
      lastMatch &&
      timeline
        .filter((r) => r.round < lastMatch.round)
        .at(-1)
        ?.rows.find((r) => r.id === w.playerClub),
    after:
      lastMatch &&
      timeline.find((r) => r.round === lastMatch.round)?.rows.find((r) => r.id === w.playerClub),
  };
}

/**
 * The promotion and relegation places of a division under its country's rules; the last division
 * relegates nobody (→LEAGUE-16).
 */
export function divisionRules(code: string, tier: number) {
  const cp = country(code);
  const regional = (cp.groups[tier]?.length || 0) > 1;
  const automatic = tier === 0 ? 0 : regional ? 1 : cp.automatic[tier - 1];
  const playoff = tier > 0 && cp.moves[tier - 1] > cp.automatic[tier - 1] ? (regional ? 3 : 4) : 0;
  const relegation = cp.moves[tier] ?? 0;
  return { automatic, playoff, relegation, cp };
}

export type Zone = 'automatic' | 'playoff' | 'relegation';
/**
 * The places of a table of `clubs` rows, live or closed, under the rules of the division it is
 * played in (for a closed season, not the tier the club plays in today).
 */
export function finalZones(code: string, tier: number, clubs: number) {
  const rules = divisionRules(code, tier);
  const zones = Array.from({ length: clubs }, (_, i): Zone | undefined =>
    i < rules.automatic
      ? 'automatic'
      : i < rules.automatic + rules.playoff
        ? 'playoff'
        : i >= clubs - rules.relegation
          ? 'relegation'
          : undefined,
  );
  return { zones };
}

export function leagueRules(w: World, ids: string[]) {
  const clubs = ids.map((id) => w.clubs.find((c) => c.id === id)).filter((c): c is Club => !!c);
  const first = clubs[0];
  if (
    !first ||
    !clubs.every(
      (c) => c.country === first.country && c.tier === first.tier && c.group === first.group,
    )
  )
    return undefined;
  return { ...divisionRules(first.country, first.tier), first };
}
