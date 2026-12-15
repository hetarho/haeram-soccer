import type { World } from '../../contracts/src/types';
import { advanceDays, advanceRound, simulateSeason } from './index';
import { staffAuthority } from './testing';
import { cachedWorld, simulatedWorld } from '../../../tests/fixtures/worlds';

/** The business club on the released model: the business, not the match model, is the subject. */
export function world(country: 'ENG' | 'BEL' = 'ENG', seed = 'business') {
  const w = simulatedWorld({ country, seed });
  w.settings = staffAuthority(2);
  return w;
}
export const finance = (w: World) => (w.inbox || []).filter((item) => item.kind === 'finance');

export function delegatedFirstDay() {
  const w = world();
  w.settings = staffAuthority(4);
  advanceDays(w, 1);
  return w;
}

function buildDelegatedThirdClose() {
  const w = delegatedFirstDay();
  for (let season = 0; season < 2; season++) simulateSeason(w);
  while (w.round < 46 && !w.bankrupt) advanceRound(w, undefined, false);
  return w;
}

export const beforeDelegatedThirdClose = () =>
  cachedWorld('delegated-third-close', buildDelegatedThirdClose.bind(undefined));
