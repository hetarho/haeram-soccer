/**
 * The same match in a hundred other worlds (→MULTI-1/2): the fixture settled again by its ordinary
 * result path, on the world as it stands at kick-off, under other names. Every stream a match draws
 * from is named by its fixture id, so another id is another world and only the match's own draws,
 * the day's form included, differ.
 */
import type { Fixture, MatchPlayback, OtherWorldScore } from '../../contracts/src/types';

export const OTHER_WORLDS = 100;

/**
 * The 90-minute scores of `f` in its other worlds, the most common first. `settle` plays a fixture
 * unobserved without recording it, so nothing is touched (→MULTI-3); a failure loses the counts,
 * never the match (→MULTI-2).
 */
export function otherWorlds(
  f: Fixture,
  settle: (f: Fixture) => MatchPlayback,
): OtherWorldScore[] | undefined {
  try {
    const scores = new Map<string, OtherWorldScore>();
    for (let n = 1; n <= OTHER_WORLDS; n++) {
      const { record } = settle({ ...f, id: `${f.id}:world${n}` });
      const { home, away } = record.regulation ?? record.score;
      const key = `${home}-${away}`;
      const seen = scores.get(key);
      if (seen) seen.count++;
      else scores.set(key, { home, away, count: 1 });
    }
    return [...scores.values()].sort(
      (a, b) => b.count - a.count || a.home + a.away - b.home - b.away || a.home - b.home,
    );
  } catch {
    return undefined;
  }
}
