/**
 * The retained replay career's starting world, built once per source fingerprint. The batch and CI
 * warm-up (`scripts/warm-worlds.ts`, T771) builds it outside the replay case's timer.
 */
import { staffAuthority } from '../../packages/engine/src/testing';
import { advanceDays, currentDay } from '../../packages/engine/src/index';
import { cachedWorld } from './cached-world';
import { retainedWorkload } from './retained-workload';

function buildRetainedReplaySeed() {
  const seed = retainedWorkload().w;
  // Every business decision delegated, the owner's manual choices too (→WEB-120).
  seed.settings = { ...staffAuthority(4), observations: seed.settings!.observations };
  // Cross the next seasonal boundary, keeping its outstanding promise.
  advanceDays(seed, 322 - currentDay(seed), undefined, false);
  return seed;
}

// A bound builder prints the same under the warm-up's tsx and vitest's transform, so both resolve
// one cache key (an inline arrow's source text differs between the two transforms).
export const retainedReplaySeed = () =>
  cachedWorld('seed:retained', buildRetainedReplaySeed.bind(undefined));
