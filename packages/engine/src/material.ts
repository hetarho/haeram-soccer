/**
 * Post-match material of an own match (→MATCH-25).
 * The script material writer uses the flat integer rows of `match/record.ts`; these helpers
 * decode them for the UI. MATERIAL_LAYOUT and REPORT_SLOTS below define the layouts.
 */
import type { MatchRecord, SeasonArchive, World } from '../../contracts/src/types';

/** Integers per shot and per side of the tactical report. */
export const MATERIAL_LAYOUT = { shot: 7, report: 30 } as const;

/** Where each tactical-report value sits within a side's 30 ints. */
export const REPORT_SLOTS = {
  finalThirdEntries: 0,
  boxEntries: 5,
  regains: 10,
  losses: 13,
  setPieceShots: 16,
  setPieceGoals: 17,
  aerialsWon: 18,
  aerials: 19,
  takeOnsWon: 20,
  takeOns: 21,
  tacklesWon: 22,
  tackles: 23,
  counterAttacks: 24,
  counterShots: 25,
  highRegains: 26,
  crosses: 27,
  cutBacks: 28,
  throughBalls: 29,
} as const;

/** Shot outcomes in their encoded order. */
export const SHOT_OUTCOMES = ['goal', 'save', 'block', 'miss'] as const;
export type ShotResult = (typeof SHOT_OUTCOMES)[number];

/** One shot; `x`, `y` in metres in the shooter's attack frame (he attacks toward x = 105). */
export interface MaterialShot {
  side: 0 | 1;
  /** Index among the shooting side's lines in `players`. */
  line: number;
  /** The shooter's id when his line is on the record (a saved record keeps only the own lines). */
  player?: string;
  x: number;
  y: number;
  xg: number;
  outcome: ShotResult;
  header: boolean;
}

export interface WonOf {
  won: number;
  total: number;
}

export interface TacticalReport {
  /** Final-third entries (a completed pass or carry crossing x = 70) by the lane they ended in. */
  finalThirdEntries: number[];
  /** Box entries by the lane they ended in. */
  boxEntries: number[];
  /** Balls won and lost by third of the point (x < 35, < 70, else) in that side's attack frame. */
  regains: [number, number, number];
  losses: [number, number, number];
  /** Shots within 10 s of a corner or free kick being taken, and their goals. */
  setPieceShots: number;
  setPieceGoals: number;
  aerials: WonOf;
  takeOns: WonOf;
  tackles: WonOf;
  /** Possessions whose first action was in the counter-attack phase, and their shots. */
  counterAttacks: number;
  counterShots: number;
  /** Balls won at x ≥ 70. */
  highRegains: number;
  crosses: number;
  cutBacks: number;
  throughBalls: number;
}

/** Each side's lines in `players`: [first index, count]. */
function linesOf(record: MatchRecord, side: 0 | 1): [number, number] {
  const counts = record.lineCounts;
  if (!counts) return side === 0 ? [0, record.players.length] : [record.players.length, 0];
  return side === 0 ? [0, counts[0]] : [counts[0], counts[1]];
}

const playerAt = (record: MatchRecord, side: 0 | 1, line: number) => {
  const [first, count] = linesOf(record, side);
  return line < count ? record.players[first + line]?.id : undefined;
};

/**
 * The own side of a saved own match: the only side whose lines it keeps. A record straight from the
 * engine keeps both sides' lines, so its own side comes from the own club instead.
 */
export function ownSideOf(record: MatchRecord, ownClub?: string): 0 | 1 | undefined {
  if (ownClub !== undefined)
    return record.home === ownClub ? 0 : record.away === ownClub ? 1 : undefined;
  const counts = record.lineCounts;
  if (!counts) return undefined;
  if (counts[0] > 0 && counts[1] === 0) return 0;
  if (counts[1] > 0 && counts[0] === 0) return 1;
  return undefined;
}

export function shotMap(record: MatchRecord): MaterialShot[] {
  const rows = record.material?.shots ?? [];
  const shots: MaterialShot[] = [];
  for (let i = 0; i + MATERIAL_LAYOUT.shot <= rows.length; i += MATERIAL_LAYOUT.shot) {
    const side = rows[i] as 0 | 1;
    const line = rows[i + 1]!;
    const player = playerAt(record, side, line);
    shots.push({
      side,
      line,
      ...(player ? { player } : {}),
      x: rows[i + 2]! / 10,
      y: rows[i + 3]! / 10,
      xg: rows[i + 4]! / 100,
      outcome: SHOT_OUTCOMES[rows[i + 5]!]!,
      header: rows[i + 6] === 1,
    });
  }
  return shots;
}

/** One side's tactical report (side 0 home, 1 away). */
export function tacticalReport(record: MatchRecord, side: 0 | 1): TacticalReport | undefined {
  const rows = record.material?.report;
  if (!rows || rows.length < 2 * MATERIAL_LAYOUT.report) return undefined;
  const R = REPORT_SLOTS;
  const at = side * MATERIAL_LAYOUT.report;
  const v = (slot: number) => rows[at + slot]!;
  const span = (slot: number, n: number) => rows.slice(at + slot, at + slot + n);
  return {
    finalThirdEntries: span(R.finalThirdEntries, 5),
    boxEntries: span(R.boxEntries, 5),
    regains: span(R.regains, 3) as [number, number, number],
    losses: span(R.losses, 3) as [number, number, number],
    setPieceShots: v(R.setPieceShots),
    setPieceGoals: v(R.setPieceGoals),
    aerials: { won: v(R.aerialsWon), total: v(R.aerials) },
    takeOns: { won: v(R.takeOnsWon), total: v(R.takeOns) },
    tackles: { won: v(R.tacklesWon), total: v(R.tackles) },
    counterAttacks: v(R.counterAttacks),
    counterShots: v(R.counterShots),
    highRegains: v(R.highRegains),
    crosses: v(R.crosses),
    cutBacks: v(R.cutBacks),
    throughBalls: v(R.throughBalls),
  };
}

/** Delete the closed season's own-match material (→MATCH-5, HIST-16). */
export function reduceSeasonMaterial(w: World, archive: SeasonArchive): void {
  // Memory holds the closing season's matches: only earlier seasons' leave it (→SAVE-32).
  for (const m of w.ownMatches) {
    if (m.year === archive.year) delete m.material;
  }
}
