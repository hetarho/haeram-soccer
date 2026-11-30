import { integer, random } from './primitives';

/**
 * Careers of managers and coaches (→STAFF-16). A coach younger than his prime is still learning:
 * he starts below the level he will reach and closes part of the gap every season, so a young
 * candidate is a bet on his potential. From 60 he fades a little each season.
 */
export interface CoachProspect {
  age: number;
  ability: number;
  potential: number;
}
/**
 * Age, current ability and ceiling of a coach first met this season, from his own stream so his
 * other attributes stay put. `peak` is the level drawn for him; below `prime` the current level
 * sits 0.7 a year under it (unless `learning` is off) and the ceiling rises up to 1.1 a year above.
 */
export function coachProspect(
  key: string,
  peak: number,
  ages: readonly [number, number],
  prime: number,
  learning = true,
): CoachProspect {
  const r = random(key);
  const age = integer(r, ages[0], ages[1]),
    room = Math.max(0, prime - age),
    ability = Math.max(20, Math.round(peak - (learning ? room * 0.7 : 0))),
    potential = Math.min(95, Math.round(peak + room * (0.2 + r() * 0.9)));
  return { age, ability, potential: Math.max(ability, potential) };
}
/** One season of a coach's career: below his ceiling he gains 15–40% of the gap, from 60 he fades. */
export function coachSeason(key: string, ability: number, potential: number, age: number) {
  const r = random(key);
  if (age >= 60) {
    const loss = integer(r, 0, 2);
    return { ability: Math.max(20, ability - loss), potential: Math.max(20, potential - loss) };
  }
  if (ability >= potential) return { ability, potential };
  const gap = potential - ability,
    gain = Math.min(gap, Math.max(1, Math.round(gap * (0.15 + r() * 0.25))));
  return { ability: ability + gain, potential };
}
/**
 * Managers are hired from 32 to 64 and reach their prime at 46; a term never runs past their 70th
 * year (→STAFF-14). When they retire is →`STAFF_RETIREMENT_AGE`.
 */
export const MANAGER_CAREER = { ages: [32, 64] as const, prime: 46, termAge: 70 };
/** Coaches are hired from 25 to 62 and reach their prime at 42. */
export const COACH_CAREER = { ages: [25, 62] as const, prime: 42 };

/**
 * Every manager and coach retires from football at an age drawn once for him (→STAFF-16): a
 * triangular draw from 60 to 76, most often 67.
 */
export const STAFF_RETIREMENT_AGE = { min: 60, mode: 67, max: 76 } as const;
const retirementAges = new Map<string, number>();
/**
 * The age `id` retires at, from a stream keyed by the seed and his person alone, so adding people
 * moves nobody else's. The inverted triangular CDF needs only + − × ÷ and √ (→ARCH-9).
 */
export function staffRetirementAge(seed: string, id: string): number {
  const key = `${seed}:staff-retirement:${id}`;
  const hit = retirementAges.get(key);
  if (hit !== undefined) return hit;
  const { min, mode, max } = STAFF_RETIREMENT_AGE,
    span = max - min,
    u = random(key)();
  const x =
    u < (mode - min) / span
      ? min + Math.sqrt(u * span * (mode - min))
      : max - Math.sqrt((1 - u) * span * (max - mode));
  const age = Math.min(max, Math.max(min, Math.round(x)));
  if (retirementAges.size > 16384) retirementAges.clear();
  retirementAges.set(key, age);
  return age;
}
/**
 * Whether `id`, born `born`, has retired by the season `w.year` opens: at the first close at or
 * after his drawn age. Nobody without an age (volunteers, older saves) retires this way.
 */
export function retiredFromFootball(
  w: { seed: string; year: number },
  id: string,
  born: number | undefined,
) {
  return born !== undefined && w.year - born >= staffRetirementAge(w.seed, id);
}
