// WORLD-6 squad age ladder and level spread: pure functions over seeds and numbers.
import { GENERATED_ATTRIBUTES } from './player';
import { clamp, integer, random } from './primitives';
/** A generated squad's places: one player of each age from 18 to 35 (→WORLD-6). */
export const SQUAD_AGES = 18;
/**
 * A club's age ladder (→WORLD-6): where it starts (`start`, 0–17) and the order of its places
 * (`order`, a permutation of the 18), drawn once from a stream of the seed and the club, so clubs
 * of one tactic do not field the same ages in the same places.
 */
export function ageLadder(seed: string, club: string) {
  const r = random(`${seed}:${club}:age-ladder`);
  const start = integer(r, 0, SQUAD_AGES - 1);
  // Fisher–Yates, so every engine shuffles alike.
  const order = Array.from({ length: SQUAD_AGES }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = integer(r, 0, i);
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return { start, order };
}
/**
 * Generated place `place`'s (0–17, `squadPlaces` order) age in `year` and its birth cohort on its
 * club's ladder: the place holds one person through the 18 seasons of a cohort, a year older each
 * season, then the next cohort's 18-year-old. `ladder` is the club's `ageLadder`, for callers
 * placing a whole squad.
 */
export function squadPlaceAge(
  seed: string,
  club: string,
  year: number,
  place: number,
  ladder = ageLadder(seed, club),
) {
  const step = year + ladder.order[place]! + ladder.start;
  return { age: 18 + (step % SQUAD_AGES), cohort: Math.floor(step / SQUAD_AGES) };
}
/**
 * WORLD-6's spread terms. `class` and `bench` are chosen within WORLD-6's ranges (±6, 3–8) to keep a
 * founding squad's market cost nearest the flat
 * draw's over strengths 50–95 and the star pay spread's eras: spread squads cost less (the age term
 * lowers the young and the old; below a star pay spread of 1 a starter lifted above OVR 80 earns
 * little more; at 95 the ceiling holds the starters), so the bench sits as near as WORLD-6 allows and
 * the class is the narrowest that still spreads the eleven to an OVR SD of 2.5 at every strength up
 * to 90 (5 leaves 2.39 at 90); T806's result lists the cost per strength and era.
 */
export const SQUAD_SPREAD_CONFIG = {
  /** A player's class: symmetric within ± this of his place's level, triangular so stars are rare. */
  class: 6,
  /** How far the bench sits below the starters' mean. */
  bench: 3,
  /** [age, term] anchors, linear between them and flat outside. */
  age: [
    [18, -7],
    [20, -4],
    [22, -1],
    [24, 0],
    [29, 0],
    [31, -1],
    [33, -3],
    [35, -5],
  ] as [number, number][],
  /** Potential headroom: `young` at `from` years or younger, narrowing linearly to `old` from `to`. */
  headroom: { from: 20, young: [10, 35], to: 27, old: [0, 4] } as {
    from: number;
    young: readonly [number, number];
    to: number;
    old: readonly [number, number];
  },
  /** Levels stay within what generated attributes reach. */
  ...GENERATED_ATTRIBUTES,
};
/** WORLD-6's age term: a young or ageing player stands below his place's level. */
export function spreadAgeTerm(age: number) {
  const anchors = SQUAD_SPREAD_CONFIG.age;
  if (age <= anchors[0]![0]) return anchors[0]![1];
  for (let i = 1; i < anchors.length; i++) {
    const [from, low] = anchors[i - 1]!,
      [to, high] = anchors[i]!;
    if (age <= to) return low + ((high - low) * (age - from)) / (to - from);
  }
  return anchors[anchors.length - 1]![1];
}
/** A generated person's class: drawn once from his own stream, so the same every season he plays. */
export function spreadClass(seed: string, id: string) {
  const r = random(`${seed}:${id}:class`);
  return SQUAD_SPREAD_CONFIG.class * (r() + r() - 1);
}
/**
 * What a generated person's class and age put on his place's level (→WORLD-6), the one term a
 * squad's member and a refill of his place take alike.
 */
export function spreadTerm(seed: string, id: string, age: number) {
  return spreadClass(seed, id) + spreadAgeTerm(age);
}
/** WORLD-6's potential headroom at `age`, rounded to whole points. */
export function spreadHeadroom(age: number): readonly [number, number] {
  const { from, young, to, old } = SQUAD_SPREAD_CONFIG.headroom;
  const t = clamp((age - from) / (to - from), 0, 1);
  return [
    Math.round(young[0] + (old[0] - young[0]) * t),
    Math.round(young[1] + (old[1] - young[1]) * t),
  ];
}
/**
 * The whole-point levels of a squad whose places' terms are `terms` (`spreadTerm`), the first
 * `starters` the eleven a club nobody owns fields (`startingSquad`): the bench sits
 * `SQUAD_SPREAD_CONFIG.bench` lower, the squad moves together until the starters' mean is
 * `strength`, then the starters alone move further as far as the ceiling takes what some of them
 * cannot reach, so the bench stays below them; whole points keep the starters' sum where it fell.
 */
export function spreadLevels(strength: number, terms: readonly number[], starters: number) {
  const { bench, floor, ceiling } = SQUAD_SPREAD_CONFIG;
  const raw = terms.map((term, i) => strength + term - (i < starters ? 0 : bench));
  const fit = (level: number) => clamp(level, floor, ceiling);
  const mean = (shift: number) =>
    raw.slice(0, starters).reduce((sum, level) => sum + fit(level + shift), 0) / starters;
  const shift = strength - raw.slice(0, starters).reduce((sum, level) => sum + level, 0) / starters;
  // The starters' own shift: the squad's, raised while the ceiling holds some of them back.
  let low = shift,
    high = shift + (ceiling - floor);
  if (mean(low) < strength)
    for (let step = 0; step < 60; step++) {
      const mid = (low + high) / 2;
      if (mean(mid) < strength) low = mid;
      else high = mid;
    }
  const lift = mean(low) < strength ? high : low;
  const levels = raw.map((level, i) => fit(level + (i < starters ? lift : shift)));
  return [...wholeLevels(levels.slice(0, starters)), ...levels.slice(starters).map(Math.round)];
}
/** Whole points with the same sum, rounded to the nearest whole, the largest remainders first. */
export function wholeLevels(levels: readonly number[]) {
  const floors = levels.map(Math.floor);
  let left =
    Math.round(levels.reduce((sum, level) => sum + level, 0)) - floors.reduce((a, b) => a + b, 0);
  const order = levels
    .map((level, i) => ({ i, rest: level - floors[i]! }))
    .sort((a, b) => b.rest - a.rest || a.i - b.i);
  for (const { i } of order) {
    if (left <= 0) break;
    floors[i]!++;
    left--;
  }
  return floors;
}
