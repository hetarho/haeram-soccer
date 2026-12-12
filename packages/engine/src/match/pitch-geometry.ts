/** The 40-cell grid, attack frame and playback coordinates (→MATCH-14, MATCH-16). */
import { PORTABLE_MATH, type MatchMath } from '../portable-math';

export const PITCH = { length: 105, width: 68 } as const;
export const LANE_EDGES = [0, 13.84, 24.84, 43.16, 54.16, 68] as const;
export const BAND_EDGES = [0, 5.5, 16.5, 35, 52.5, 70, 88.5, 99.5, 105] as const;
export const LANE_KEYS = ['leftWide', 'leftHalf', 'central', 'rightHalf', 'rightWide'] as const;
export const BAND_KEYS = [
  'ownGoalArea',
  'ownBox',
  'defensiveThird',
  'ownMiddle',
  'oppMiddle',
  'frontOfBox',
  'box',
  'goalArea',
] as const;
export type Lane = 0 | 1 | 2 | 3 | 4;
export type Band = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
/** `[x, y]` in metres; x runs along the pitch from the acting side's own goal line, y from its left touchline. */
export type Point = readonly [number, number];

const GOAL: Point = [PITCH.length, PITCH.width / 2];
const POST_HIGH: Point = [PITCH.length, 37.66];
const POST_LOW: Point = [PITCH.length, 30.34];

function edgeIndex(edges: readonly number[], value: number, last: number): number {
  let index = 0;
  for (let i = 1; i < edges.length - 1; i += 1) if (value >= edges[i]!) index = i;
  return Math.min(index, last);
}

export function laneOf(y: number): Lane {
  return edgeIndex(LANE_EDGES, y, 4) as Lane;
}

export function bandOf(x: number): Band {
  return edgeIndex(BAND_EDGES, x, 7) as Band;
}

/** The cell a point falls in: `band * 5 + lane`. */
export function cellOf(p: Point): number {
  return bandOf(p[0]) * 5 + laneOf(p[1]);
}

export function cellLane(cell: number): Lane {
  return (cell % 5) as Lane;
}

export function cellBand(cell: number): Band {
  return Math.floor(cell / 5) as Band;
}

/** The key the baseline JSON files cells by. */
export function cellKey(cell: number): string {
  return `${LANE_KEYS[cellLane(cell)]}.${BAND_KEYS[cellBand(cell)]}`;
}

/** Mirror a point into the attack frame of `side` (side 1 attacks the other way); self-inverse. */
export function attackFrame(side: 0 | 1, p: Point): Point {
  return side === 0 ? p : [PITCH.length - p[0], PITCH.width - p[1]];
}

/** `attackFrame` as a fresh mutable pair; the flip is its own inverse, so it also takes a side's frame back to the engine frame. */
export function toEngine(side: 0 | 1, p: Point): [number, number] {
  const q = attackFrame(side, p);
  return [q[0], q[1]];
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function inBox(p: Point): boolean {
  return p[0] >= BAND_EDGES[6]! && p[1] >= LANE_EDGES[1] && p[1] <= LANE_EDGES[4];
}

export function inGoalArea(p: Point): boolean {
  return p[0] >= BAND_EDGES[7]! && p[1] >= LANE_EDGES[2] && p[1] <= LANE_EDGES[3];
}

/** `math` is the match's (`GridState.math`); measurements without a match read the same table. */
export function distance(a: Point, b: Point, math: MatchMath = PORTABLE_MATH): number {
  return math.hypot(a[0] - b[0], a[1] - b[1]);
}

export function goalDistance(p: Point, math: MatchMath = PORTABLE_MATH): number {
  return distance(p, GOAL, math);
}

/** The angle the goal mouth subtends at the point, in radians. */
export function goalAngle(p: Point, math: MatchMath = PORTABLE_MATH): number {
  const high = math.atan2(POST_HIGH[1] - p[1], POST_HIGH[0] - p[0]);
  const low = math.atan2(POST_LOW[1] - p[1], POST_LOW[0] - p[0]);
  return Math.abs(high - low);
}

/** A fresh pair in playback units, unmirrored and unclamped for velocities and off-pitch points. */
export function playbackUnits(p: Point): [number, number] {
  return [(p[0] * 100) / PITCH.length, (p[1] * 100) / PITCH.width];
}

/** Playback units (0–100 on both axes); periods 2 and 4 are mirrored (100 − u). */
export function toUnits(p: Point, period: 1 | 2 | 3 | 4): [number, number] {
  const units = playbackUnits(p);
  if (period === 2 || period === 4) {
    units[0] = 100 - units[0];
    units[1] = 100 - units[1];
  }
  return units;
}
