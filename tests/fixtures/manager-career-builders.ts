/** Explicit regeneration only: browser assertions load snapshots instead of running these builders. */
import type { World } from '../../packages/contracts/src/types';
import { careerWorld } from '../../packages/engine/src/career.testkit';
import { manualSettings, staffAuthority } from '../../packages/engine/src/testing';
import {
  advanceRound,
  managerCandidates,
  managerTerm,
  operate,
  simulateSeason,
  yearlyStaff,
} from '../../packages/engine/src/index';
import { onPreviousRevision } from './earlier-saves';
import { withoutManagerHistory } from './worlds';

const freeManager = (w: World, except: readonly string[] = []) =>
  managerCandidates(w).find((offer) => offer.source === 'free' && !except.includes(offer.id));
function hire(w: World, id: string | undefined) {
  if (!id) throw new Error('no free manager to appoint');
  operate(w, { type: 'hire', id });
}
/** Whole rounds until the own club has settled `n` more matches. */
function playOwnMatches(w: World, n = 1) {
  const target = w.ownMatches.length + n;
  for (let round = 0; round < 12 && w.ownMatches.length < target; round++)
    advanceRound(w, undefined, false);
  if (w.ownMatches.length < target) throw new Error('the own club settled no match in 12 rounds');
}

export function buildManagerJourneyWorld(): World {
  // The first seed whose taken-over club wins the 1950 cup with its manager.
  for (const seed of [
    'manager-journey-2',
    'manager-journey',
    'manager-journey-4',
    'manager-journey-5',
    'manager-journey-6',
  ]) {
    const w = careerWorld({ country: 'ENG', seed });
    // The owner appoints the managers this story follows, so he holds a new game's own work, which
    // he does only in manual mode (→WEB-45/120).
    w.settings = manualSettings();
    w.cash = '999999999999';
    for (const player of w.players)
      for (const key of Object.keys(player.attrs) as (keyof typeof player.attrs)[])
        player.attrs[key] = 99;
    const cup = () => w.cups?.find((entry) => entry.country === 'ENG');
    for (let round = 0; round < 46 && !cup()?.winner; round++) advanceRound(w, undefined, false);
    if (cup()?.winner !== w.playerClub) continue;
    // He must still be in charge on the first day of 1951: a one-season school (the firefighter
    // manager-journey-2 offers first on the released model) leaves at the 1950 close instead.
    const closer = managerCandidates(w).find(
      (offer) => offer.source === 'free' && managerTerm(offer) > 1,
    )!;
    hire(w, closer.id);
    simulateSeason(w);
    // The first day of 1951: another manager, then the one he replaced again.
    hire(w, freeManager(w, [closer.id])?.id);
    hire(w, closer.id);
    // At trust 0 he resigns (→STAFF-47), as at a season boundary, on this day.
    w.manager = { ...w.manager, trust: 0 };
    yearlyStaff(w);
    if (!w.manager.interim) throw new Error('the reappointed manager did not resign');
    playOwnMatches(w, 2);
    for (let n = 0; n < 21; n++) {
      hire(w, freeManager(w, [w.manager.id])?.id);
      playOwnMatches(w);
    }
    if (w.critical) throw new Error(`the journey career holds a blocking alert: ${w.critical}`);
    return w;
  }
  throw new Error('no seeded journey career whose first manager wins the cup');
}

export function buildManagerActivationWorld(): World {
  const w = careerWorld({ country: 'ENG', seed: 'manager-activation' });
  w.cash = '999999999999';
  // Every business decision delegated, so the seeded seasons leave no owner answer pending; the
  // owner's manual choices too (→WEB-120).
  w.settings = { ...staffAuthority(4), observations: w.settings!.observations };
  for (let round = 0; round < 20; round++) advanceRound(w, undefined, false);
  hire(w, freeManager(w)?.id);
  simulateSeason(w);
  if (w.critical) hire(w, freeManager(w)?.id);
  for (let round = 0; round < 3; round++) advanceRound(w, undefined, false);
  // Saved by the game before this one, before manager history (→SAVE-23/24).
  return onPreviousRevision(withoutManagerHistory(w));
}
