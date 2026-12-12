/** Pure fixture reconstruction shared by season preparation and the save codec. */
import type { Club, Fixture, LeagueDeduction, TableRow, World } from '../../contracts/src/types';
import { compareIds } from './primitives';

export function groupKey(c: Club) {
  return `${c.country}:${c.tier}:${c.group}`;
}
/** Fresh professional groups in first-seen order, with clubs in world order within each group. */
export function leagueGroups(clubs: readonly Club[], include?: (club: Club) => boolean) {
  const groups = new Map<string, Club[]>();
  for (const club of clubs) {
    if (club.representative || (include && !include(club))) continue;
    const key = groupKey(club);
    const group = groups.get(key);
    if (group) group.push(club);
    else groups.set(key, [club]);
  }
  return groups;
}

/** Circle schedule in input order. Rounds and slots start at zero. Byes leave gaps in the slots. */
export function forEachRoundRobinPair<T>(
  participants: readonly T[],
  double: boolean,
  visit: (home: T, away: T, round: number, slot: number, rounds: number) => void,
) {
  if (participants.length < 2) return;
  const size = participants.length + (participants.length % 2);
  const cycle = size - 1;
  const rounds = cycle * (double ? 2 : 1);
  // Position zero stays fixed. Rotate the remaining positions right, including a virtual bye.
  const at = (position: number, offset: number) => {
    if (position === 0) return participants[0];
    const source = position - offset;
    return participants[source > 0 ? source : source + cycle];
  };
  for (let round = 0; round < rounds; round++) {
    const offset = round % cycle;
    const returnLeg = round >= cycle;
    const reverse = (offset % 2 === 1) !== returnLeg;
    for (let slot = 0; slot < size / 2; slot++) {
      const a = at(slot, offset);
      const b = at(cycle - slot, offset);
      if (a == null || b == null) continue;
      if (reverse) visit(b, a, round, slot, rounds);
      else visit(a, b, round, slot, rounds);
    }
  }
}

export function fixturesFor(clubs: Club[], year: number, globalRounds = 46): Fixture[] {
  const ordered = [...clubs].sort((a, b) => compareIds(a.id, b.id));
  const matches: Fixture[] = [];
  forEachRoundRobinPair(ordered, true, (home, away, round, slot, rounds) => {
    const key = groupKey(home);
    matches.push({
      id: `${year}:${key}:${round}:${slot}`,
      year,
      round: Math.floor((round * globalRounds) / rounds) + 1,
      kind: 'league',
      home: home.id,
      away: away.id,
      country: home.country,
      groupKey: key,
    });
  });
  return matches;
}
/** Every professional group's round robin this season (→LEAGUE-1). */
export function buildSeasonFixtures(w: Pick<World, 'clubs' | 'year'>): Fixture[] {
  const groups = leagueGroups(w.clubs);
  const fixtures: Fixture[] = [];
  for (const cs of groups.values()) fixtures.push(...fixturesFor(cs, w.year));
  return fixtures;
}
/** Settled match points after separately recorded administrative deductions. */
export const leaguePoints = (row: Pick<TableRow, 'points' | 'deducted'>) =>
  row.points - (row.deducted ?? 0);

/** A compact record carries settled points and its administrative deduction separately. */
export function archivedLeaguePoints(
  archive: { leagueDeductions?: Record<string, LeagueDeduction> },
  club: string,
  points: number,
) {
  return leaguePoints({ points, deducted: archive.leagueDeductions?.[club]?.deducted });
}
export const emptyTable = (): TableRow => ({
  played: 0,
  won: 0,
  drawn: 0,
  lost: 0,
  gf: 0,
  ga: 0,
  points: 0,
});

/** The settled league ordering, shared by season outcomes and individual award team credit. */
export function ranked<T extends Pick<Club, 'id'>>(w: Pick<World, 'tables'>, clubs: readonly T[]) {
  return [...clubs].sort((a, b) => {
    const x = w.tables[a.id] || emptyTable(),
      y = w.tables[b.id] || emptyTable();
    return (
      leaguePoints(y) - leaguePoints(x) ||
      y.gf - y.ga - (x.gf - x.ga) ||
      y.gf - x.gf ||
      compareIds(a.id, b.id)
    );
  });
}

/** Preserve the existing six-column history tuples and add only actual deduction receipts. */
export function archiveLeagueDeductions(w: Pick<World, 'tables'>, clubs = Object.keys(w.tables)) {
  const rows = clubs
    .map((club) => [club, w.tables[club]] as const)
    .filter(([, row]) => row?.deducted !== undefined);
  return rows.length
    ? {
        leagueDeductions: Object.fromEntries(
          rows.map(([club, row]) => [
            club,
            { deducted: row.deducted!, deductionReason: 'administration' as const },
          ]),
        ),
      }
    : {};
}
