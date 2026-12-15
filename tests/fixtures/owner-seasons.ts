import { simulateSeason } from '../../packages/engine/src/index';
import { world } from '../../packages/engine/src/finance.testkit';
import { manualSettings } from '../../packages/engine/src/testing';
import { cachedWorld } from './cached-world';

function buildOwnerSeasons8() {
  const w = world();
  w.settings = manualSettings();
  for (let season = 0; season < 8; season++) simulateSeason(w);
  return w;
}

// Bound builder text is stable across the tsx and Vitest transforms.
export const ownerSeasons8 = () =>
  cachedWorld('owner-seasons-8', buildOwnerSeasons8.bind(undefined));
