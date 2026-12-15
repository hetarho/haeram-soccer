import { cachedWorld } from '../../../tests/fixtures/cached-world';
import { careerWorld } from './career.testkit';
import { MATCH_MODEL_RELEASE, type MatchModelRelease, simulateSeason } from './index';
import { staffAuthority } from './testing';

/** The calendar club taken over under `release` (default the switch as it stands). */
export function world(
  country: 'ENG' | 'BEL' = 'ENG',
  release: MatchModelRelease = MATCH_MODEL_RELEASE,
) {
  const w = careerWorld({ country, seed: 'calendar' }, release);
  w.settings = staffAuthority(2);
  w.cash = '999999999999';
  return w;
}

export const progressionCareer = { country: 'ENG', seed: 'haeram-demo' } as const;

function buildClosedSeason() {
  return simulateSeason(careerWorld(progressionCareer));
}

export const closedProgressionSeason = () =>
  cachedWorld('calendar-closed:ENG:haeram-demo', buildClosedSeason.bind(undefined));
